/**
 * 服务端地理数据网格化持久缓存（OSM 原始要素级）
 *
 * 决策记录（延续 data_store.ts「JSON 文件起步、零新依赖」与 tile_proxy.ts「内存+磁盘+定时清扫+测试注入」范式）：
 * - 网格粒度 geohash6（≈1.2km×0.6km）：与客户端 500m~2km 半径查询匹配；交叉/重叠 bbox
 *   请求自动共享单元数据，按 OSM id 去重并集累积 → 运行越久服务端数据越完整；
 * - 只缓存原始要素（Overpass elements），不缓存分析结果（分析结果版本敏感易过期，
 *   原始要素累积后由客户端实时计算，防语义漂移）；
 * - 要素按「与单元相交」归属（node 按坐标单点；way 按其 geometry 逐点），单元命中时
 *   返回与请求 bbox 相交的全部要素，语义与 Overpass bbox 查询一致（跨边界要素不丢）；
 * - 截断响应（Overpass truncated）的覆盖矩形带 partial 标记，绝不参与完整命中（防污染）；
 * - 请求 bbox 覆盖单元 > MAX_QUERY_CELLS 时降级整 ql 出站（正确性优先），出站结果仍按
 *   单元落盘累积，供后续小请求命中（数据越用越全的闭环）。
 */

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

/** geohash 基准 32 字符表（RFC 4648 变体，剔除 a/i/l/o 防混淆） */
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';
export const GEOHASH_PRECISION = 6;            // geohash6 单元 ≈ 1.2km(经)×0.6km(纬)
/** geohash6 单元近似尺寸（度）：纬度 180/2^15；经度 360/2^15（赤道最大，高纬仅影响采样密度） */
export const CELL_LAT_DEG = 180 / 2 ** 15;
export const CELL_LNG_DEG = 360 / 2 ** 15;
export const CELL_TTL_MS = 24 * 3600 * 1000;   // 完整单元 TTL（磁盘按 mtime 判定）
export const PARTIAL_TTL_MS = 15 * 60 * 1000;  // 截断区域短 TTL（covered 矩形带 partial 标记，过期矩形不参与判定）
export const DISK_CAP_BYTES = 512 * 1024 * 1024; // 磁盘容量预算（超限按 mtime LRU 清理至 80%）
// 单请求补齐单元上限（超出降级整 ql 出站，正确性优先）。
// 注意 cellKeysFor 采样外扩（±1 单元 + 半格步长）使任意 bbox 最少覆盖 3×3=9 单元，
// 故上限须 ≥9 否则增量补齐路径永不触发；16 可容纳「半径 ~300m / 平移小步」级请求。
export const MAX_QUERY_CELLS = 16;
const MEM_CACHE_MAX = 256;                     // 单元文件内存缓存 LRU 上限
const MEM_CACHE_TTL = 30 * 60 * 1000;          // 单元内存 TTL（短于磁盘：尽快感知 OSM 数据更新）

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

/** [south, west, north, east] */
export type Bbox = [number, number, number, number];

/** 该单元「实际完整查询过」的矩形集合（partial 标记截断查询，不参与完整命中） */
export interface CoveredRect {
  s: number;
  w: number;
  n: number;
  e: number;
  ts: number;
  partial?: boolean;
}

/** OSM 原始要素（Overpass elements 的宽松结构，直接透传原始 JSON） */
export interface GeoElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  geometry?: Array<{ lat: number; lon: number }>;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  [k: string]: unknown;
}

export interface GeoCellFile {
  /** 已完整查询过的矩形（截断查询带 partial 标记） */
  covered: CoveredRect[];
  /** 与单元相交的 OSM 要素（按 type/id 去重） */
  elements: GeoElement[];
  updatedAt: number;
}

/** parseOverpassQL 白名单解析结果 */
export interface ParsedOverpassQL {
  bbox: Bbox;
  /** 子查询 tag 体（不含 bbox 括号，如 way["highway"~"..."]），用于指纹与 ql 重写 */
  tags: string[];
}

// ═══════════════════════════════════════
// geohash 编解码（零依赖自实现）
// ═══════════════════════════════════════

/** 经纬度 → geohash（经度优先交替二分） */
function geohashEncode(lat: number, lng: number, precision: number): string {
  let latMin = -90, latMax = 90, lngMin = -180, lngMax = 180;
  let isLng = true, ch = 0, bits = 0;
  let out = '';
  while (out.length < precision) {
    if (isLng) {
      const mid = (lngMin + lngMax) / 2;
      if (lng >= mid) { ch = ch * 2 + 1; lngMin = mid; } else { ch = ch * 2; lngMax = mid; }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) { ch = ch * 2 + 1; latMin = mid; } else { ch = ch * 2; latMax = mid; }
    }
    isLng = !isLng;
    bits++;
    if (bits % 5 === 0) {
      out += BASE32[ch];
      ch = 0;
    }
  }
  return out;
}

/** geohash → 单元 bbox [s, w, n, e] */
function geohashDecode(key: string): Bbox {
  let latMin = -90, latMax = 90, lngMin = -180, lngMax = 180;
  let isLng = true;
  for (const ch of key) {
    const idx = BASE32.indexOf(ch);
    if (idx < 0) continue; // 非法字符：保持区间不变（调用方已限制 geohash 精度）
    for (let b = 4; b >= 0; b--) {
      const bit = (idx >> b) & 1;
      if (isLng) {
        const mid = (lngMin + lngMax) / 2;
        if (bit) lngMin = mid; else lngMax = mid;
      } else {
        const mid = (latMin + latMax) / 2;
        if (bit) latMin = mid; else latMax = mid;
      }
      isLng = !isLng;
    }
  }
  return [latMin, lngMin, latMax, lngMax];
}

// ═══════════════════════════════════════
// 目录 / 文件路径（env 可覆盖、测试注入）
// ═══════════════════════════════════════

let overrideDir: string | null = null;

/** 缓存根目录（默认 server/data/geo_cache，env GEO_CACHE_DIR 或测试注入可覆盖） */
export function geoCacheDir(): string {
  return overrideDir
    ?? process.env.GEO_CACHE_DIR
    ?? path.resolve(process.cwd(), 'server', 'data', 'geo_cache');
}

/** 单元文件路径：{root}/{categoryFingerprint}/{geohash6}.json */
function cellFilePath(fingerprint: string, cellKey: string): string {
  return path.join(geoCacheDir(), fingerprint, `${cellKey}.json`);
}

/** 测试注入：重定向缓存目录 */
export function setGeoCacheDirForTest(dir: string): void {
  overrideDir = dir;
}

// ═══════════════════════════════════════
// 单元内存缓存（LRU：Map 重插保持尾序，超限删头部）
// ═══════════════════════════════════════

const cellMemCache = new Map<string, { cell: GeoCellFile; ts: number }>();

function memGet(key: string): GeoCellFile | null {
  const entry = cellMemCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > MEM_CACHE_TTL) {
    cellMemCache.delete(key);
    return null;
  }
  cellMemCache.delete(key);
  cellMemCache.set(key, entry);
  return entry.cell;
}

function memSet(key: string, cell: GeoCellFile): void {
  cellMemCache.delete(key);
  cellMemCache.set(key, { cell, ts: Date.now() });
  while (cellMemCache.size > MEM_CACHE_MAX) {
    const first = cellMemCache.keys().next().value;
    if (first === undefined) break;
    cellMemCache.delete(first);
  }
}

// ═══════════════════════════════════════
// 单元读写（惰性读盘 + 内存缓存；写失败仅降级不阻断，复刻 writeDiskTile）
// ═══════════════════════════════════════

function emptyCell(): GeoCellFile {
  return { covered: [], elements: [], updatedAt: Date.now() };
}

function readCellFile(p: string): GeoCellFile | null {
  try {
    if (!fs.existsSync(p)) return null;
    const st = fs.statSync(p);
    if (Date.now() - st.mtimeMs > CELL_TTL_MS) {
      fs.unlinkSync(p); // 过期直接清理
      return null;
    }
    const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as Partial<GeoCellFile>;
    if (!raw || !Array.isArray(raw.covered) || !Array.isArray(raw.elements)) return null;
    return {
      covered: raw.covered.filter(r => typeof r?.s === 'number' && typeof r?.w === 'number'
        && typeof r?.n === 'number' && typeof r?.e === 'number'),
      elements: raw.elements,
      updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : st.mtimeMs,
    };
  } catch {
    return null;
  }
}

/** 加载单元（内存缓存优先；文件缺失/损坏/过期 → null） */
export function loadCell(fingerprint: string, cellKey: string): GeoCellFile | null {
  const memKey = `${fingerprint}:${cellKey}`;
  const hit = memGet(memKey);
  if (hit) return hit;
  const cell = readCellFile(cellFilePath(fingerprint, cellKey));
  if (cell) memSet(memKey, cell);
  return cell;
}

/** 落盘单元（同步写 + 失败降级；写成功同步更新内存缓存） */
export function saveCell(fingerprint: string, cellKey: string, cell: GeoCellFile): void {
  cell.updatedAt = Date.now();
  try {
    const p = cellFilePath(fingerprint, cellKey);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify({ covered: cell.covered, elements: cell.elements, updatedAt: cell.updatedAt }));
    memSet(`${fingerprint}:${cellKey}`, cell);
  } catch {
    // 磁盘写失败仅降级（内存缓存仍可用），不阻断响应
  }
}

// ═══════════════════════════════════════
// Overpass QL 白名单解析（客户端 geospatial_fetch.buildOverpassQL 格式）
// ═══════════════════════════════════════

const SUB_QUERY_RE = /^(node|way|relation)(\[[^\]]*\])?\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)$/;

/**
 * 白名单校验客户端 QL：
 * 须匹配 `[out:json][timeout:\d+];(...);out body geom center;` 结构，
 * 且每个子查询均带 (s,w,n,e) bbox 形式（无 around 等非 bbox 查询），所有子查询 bbox 一致。
 * 不匹配返回 null → 路由走原整 ql 路径（缓存降级不阻断请求）。
 */
export function parseOverpassQL(ql: string): ParsedOverpassQL | null {
  if (typeof ql !== 'string' || ql.length === 0) return null;
  if (!ql.startsWith('[out:json][timeout:') || !ql.endsWith(');out body geom center;')) return null;
  const bodyStart = ql.indexOf(';(') + 2;
  const bodyEnd = ql.length - ');out body geom center;'.length;
  if (bodyStart <= 2 || bodyEnd <= bodyStart) return null;
  const body = ql.slice(bodyStart, bodyEnd);
  const parts = body.split(';').filter(s => s.trim().length > 0);
  if (parts.length === 0) return null;
  const tags: string[] = [];
  let bbox: Bbox | null = null;
  for (const part of parts) {
    const m = SUB_QUERY_RE.exec(part.trim());
    if (!m) return null;
    const s = Number(m[3]), w = Number(m[4]), n = Number(m[5]), e = Number(m[6]);
    if (![s, w, n, e].every(Number.isFinite)) return null;
    if (s >= n || w >= e || s < -90 || n > 90 || w < -180 || e > 180) return null;
    const cur: Bbox = [s, w, n, e];
    if (!bbox) bbox = cur;
    else if (bbox[0] !== cur[0] || bbox[1] !== cur[1] || bbox[2] !== cur[2] || bbox[3] !== cur[3]) return null;
    tags.push(m[1] + (m[2] ?? ''));
  }
  return bbox ? { bbox, tags } : null;
}

/** categories 指纹：子查询 tag 体拼接 sha1（目录层级，稳定不依赖 bbox） */
export function categoryFingerprint(tags: string[]): string {
  return createHash('sha1').update(tags.join('|')).digest('hex').slice(0, 12);
}

// ═══════════════════════════════════════
// 单元集合 / 覆盖判定
// ═══════════════════════════════════════

/**
 * bbox → 覆盖的 geohash6 单元集合。
 * 采样步长取单元尺寸一半（边缘外扩一个步长防边界跨单元遗漏），去重返回。
 */
export function cellKeysFor(bbox: Bbox): string[] {
  const [s, w, n, e] = bbox;
  const stepLat = CELL_LAT_DEG / 2;
  const stepLng = CELL_LNG_DEG / 2;
  const keys = new Set<string>();
  for (let lat = s - CELL_LAT_DEG; lat <= n + CELL_LAT_DEG; lat += stepLat) {
    if (lat < -90 || lat > 90) continue;
    for (let lng = w - CELL_LNG_DEG; lng <= e + CELL_LNG_DEG; lng += stepLng) {
      if (lng < -180 || lng > 180) continue;
      keys.add(geohashEncode(lat, lng, GEOHASH_PRECISION));
    }
  }
  return [...keys];
}

/** geohash 单元 → 单元 bbox */
export function cellBboxOf(cellKey: string): Bbox {
  return geohashDecode(cellKey);
}

/** 矩形列表是否完整覆盖矩形 region（采样判定：region 网格采样点须全部落在非 partial 矩形内） */
function isRectCovered(rects: CoveredRect[], region: Bbox): boolean {
  if (rects.length === 0) return false;
  const [s, w, n, e] = region;
  const stepLat = CELL_LAT_DEG / 2;
  const stepLng = CELL_LNG_DEG / 2;
  for (let lat = s; lat <= n + 1e-9; lat += stepLat) {
    for (let lng = w; lng <= e + 1e-9; lng += stepLng) {
      const cl = Math.min(lat, n);
      const cw = Math.min(lng, e);
      let covered = false;
      for (const r of rects) {
        if (r.partial) continue; // 截断区域不参与完整命中
        if (cl >= r.s && cl <= r.n && cw >= r.w && cw <= r.e) { covered = true; break; }
      }
      if (!covered) return false;
    }
  }
  return true;
}

/** 请求 bbox 是否被已加载单元的 covered 并集完整覆盖（含截断 partial 排除） */
export function isFullyCovered(cells: Map<string, GeoCellFile>, reqBbox: Bbox): boolean {
  const rects: CoveredRect[] = [];
  for (const cell of cells.values()) {
    if (cell) rects.push(...cell.covered);
  }
  return isRectCovered(rects, reqBbox);
}

/** 缺失单元：请求 bbox 覆盖的单元中，其与请求交集矩形未被 covered 完整覆盖者（增量补齐目标） */
export function missingCells(reqBbox: Bbox, cells: Map<string, GeoCellFile>): string[] {
  const out: string[] = [];
  for (const key of cellKeysFor(reqBbox)) {
    const cell = cells.get(key);
    if (!cell) { out.push(key); continue; }
    const [cs, cw, cn, ce] = cellBboxOf(key);
    const inter: Bbox = [
      Math.max(cs, reqBbox[0]),
      Math.max(cw, reqBbox[1]),
      Math.min(cn, reqBbox[2]),
      Math.min(ce, reqBbox[3]),
    ];
    if (inter[0] >= inter[2] || inter[1] >= inter[3]) continue; // 无交集（cellKeysFor 边界外扩导致）
    if (!isRectCovered(cell.covered, inter)) out.push(key);
  }
  return out;
}

// ═══════════════════════════════════════
// 要素去重合并 / 单元落盘
// ═══════════════════════════════════════

/** 按 `${type}/${id}` 去重合并（新数据覆盖旧数据——OSM 数据更新优先） */
export function mergeElements(existing: GeoElement[], incoming: GeoElement[]): GeoElement[] {
  if (incoming.length === 0) return existing;
  const seen = new Map<string, GeoElement>();
  for (const el of existing) {
    if (el && typeof el.id === 'number' && typeof el.type === 'string') {
      seen.set(`${el.type}/${el.id}`, el);
    }
  }
  for (const el of incoming) {
    if (el && typeof el.id === 'number' && typeof el.type === 'string') {
      seen.set(`${el.type}/${el.id}`, el);
    }
  }
  return [...seen.values()];
}

/** 要素归属单元集合：node 单点；way 按其 geometry 逐点；relation 按 center（均去重） */
function cellKeysOfElement(el: GeoElement): string[] {
  const out = new Set<string>();
  if (el.type === 'node' && typeof el.lat === 'number' && typeof el.lon === 'number') {
    out.add(geohashEncode(el.lat, el.lon, GEOHASH_PRECISION));
  } else if (el.type === 'way' && Array.isArray(el.geometry)) {
    for (const g of el.geometry) {
      if (g && typeof g.lat === 'number' && typeof g.lon === 'number') {
        out.add(geohashEncode(g.lat, g.lon, GEOHASH_PRECISION));
      }
    }
  } else if (el.center && typeof el.center.lat === 'number' && typeof el.center.lon === 'number') {
    out.add(geohashEncode(el.center.lat, el.center.lon, GEOHASH_PRECISION));
  }
  return [...out];
}

/**
 * 出站结果按单元落盘：要素存入与其相交的单元（语义与 Overpass bbox 查询一致），
 * 查询 bbox 记入所有覆盖单元 covered；截断响应（truncated）记 partial 标记，绝不作为完整数据。
 * 返回实际写入的单元数。
 */
export function storeIntoCells(fingerprint: string, reqBbox: Bbox, json: unknown, truncated: boolean): number {
  const elements = (json as { elements?: GeoElement[] } | null)?.elements;
  if (!Array.isArray(elements)) return 0;
  const keys = new Set(cellKeysFor(reqBbox));
  const cellMap = new Map<string, GeoElement[]>();
  for (const el of elements) {
    for (const k of cellKeysOfElement(el)) {
      if (!keys.has(k)) continue;
      let arr = cellMap.get(k);
      if (!arr) { arr = []; cellMap.set(k, arr); }
      arr.push(el);
    }
  }
  // 空结果防污染（用户实测：207/338 单元为 0 要素空单元被标记已覆盖，24h 内短路真实数据）：
  // 整请求 0 要素时 covered 矩形带 partial 标记（15min 短 TTL），避免镜像偶发空响应被当"确认无数据"长期缓存
  const effectiveTruncated = truncated || elements.length === 0;
  const rect: CoveredRect = { s: reqBbox[0], w: reqBbox[1], n: reqBbox[2], e: reqBbox[3], ts: Date.now(), ...(effectiveTruncated ? { partial: true } : {}) };
  // covered 记入请求 bbox 覆盖的全部单元——含空结果单元（确认该区域无数据），
  // 否则无要素区域永远无法标记已覆盖，每次请求反复出站；要素仅写入与其相交的单元
  let written = 0;
  for (const key of keys) {
    const cell = loadCell(fingerprint, key) ?? emptyCell();
    const els = cellMap.get(key);
    if (els) cell.elements = mergeElements(cell.elements, els);
    cell.covered.push(rect);
    // covered 矩形超过 64 条时压缩：合并同区域的旧矩形（防单元文件无限膨胀）
    if (cell.covered.length > 64) {
      cell.covered = cell.covered.slice(-32);
    }
    saveCell(fingerprint, key, cell);
    written++;
  }
  return written;
}

/** 将已加载单元的全部要素去重合并（响应组装用） */
export function collectElements(cells: Map<string, GeoCellFile>): GeoElement[] {
  let merged: GeoElement[] = [];
  for (const cell of cells.values()) {
    if (cell) merged = mergeElements(merged, cell.elements);
  }
  return merged;
}

// ═══════════════════════════════════════
// 统计（阶段三 admin 端点数据源）
// ═══════════════════════════════════════

export interface GeoCacheStats {
  requests: number;
  hits: number;
  outbound: number;
  cells: number;
  elements: number;
  partialCells: number;
  diskBytes: number;
  categories: Record<string, { cells: number; elements: number }>;
}

const memStats = { requests: 0, hits: 0, outbound: 0 };

/** 网格路径请求打点 */
export function noteGeoCacheRequest(hit: boolean): void {
  memStats.requests++;
  if (hit) memStats.hits++;
}

/** 出站次数打点 */
export function noteGeoCacheOutbound(): void {
  memStats.outbound++;
}

/** 测试清理内存计数 */
export function clearGeoCacheStatsForTest(): void {
  memStats.requests = 0;
  memStats.hits = 0;
  memStats.outbound = 0;
}

/** 缓存统计（内存计数 + 磁盘遍历；供 admin /api/admin/geo-cache-stats） */
export function geoCacheStats(): GeoCacheStats {
  const root = geoCacheDir();
  const categories: Record<string, { cells: number; elements: number }> = {};
  let cells = 0, elements = 0, partialCells = 0, diskBytes = 0;
  try {
    if (fs.existsSync(root)) {
      for (const fp of fs.readdirSync(root)) {
        const fpDir = path.join(root, fp);
        if (!fs.statSync(fpDir).isDirectory()) continue;
        const cat: { cells: number; elements: number } = { cells: 0, elements: 0 };
        categories[fp] = cat;
        for (const name of fs.readdirSync(fpDir)) {
          if (!name.endsWith('.json')) continue;
          const p = path.join(fpDir, name);
          try {
            const st = fs.statSync(p);
            diskBytes += st.size;
            const cell = readCellFile(p);
            if (cell) {
              cells++;
              cat.cells++;
              elements += cell.elements.length;
              cat.elements += cell.elements.length;
              if (cell.covered.some(r => r.partial)) partialCells++;
            }
          } catch { /* 坏文件跳过 */ }
        }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  return { ...memStats, cells, elements, partialCells, diskBytes, categories };
}

// ═══════════════════════════════════════
// 缓存管理面板（概览统计 / 条目枚举 / 单条删除 / 整区清空）
// ═══════════════════════════════════════

/** 磁盘单元条目元数据（缓存管理面板枚举用） */
export interface GeoCacheEntryMeta {
  fingerprint: string;
  cellKey: string;
  bytes: number;
  mtimeMs: number;
}

/** 枚举磁盘单元（mtime 新→旧，limit 截断；供缓存管理面板） */
export function listGeoCacheCells(limit = 1000): GeoCacheEntryMeta[] {
  const root = geoCacheDir();
  const out: GeoCacheEntryMeta[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const fp of fs.readdirSync(root)) {
      const fpDir = path.join(root, fp);
      if (!fs.statSync(fpDir).isDirectory()) continue;
      for (const name of fs.readdirSync(fpDir)) {
        if (!name.endsWith('.json')) continue;
        const p = path.join(fpDir, name);
        try {
          const st = fs.statSync(p);
          out.push({ fingerprint: fp, cellKey: name.replace(/\.json$/, ''), bytes: st.size, mtimeMs: st.mtimeMs });
        } catch { /* 并发删除等竞态：跳过 */ }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out.slice(0, limit);
}

/** 删除单个单元（磁盘 + 内存缓存同步清除）；返回是否命中任一 */
export function deleteGeoCacheCell(fingerprint: string, cellKey: string): boolean {
  const memHit = cellMemCache.delete(`${fingerprint}:${cellKey}`);
  let fileHit = false;
  try {
    const p = cellFilePath(fingerprint, cellKey);
    if (fs.existsSync(p)) { fs.unlinkSync(p); fileHit = true; }
  } catch { /* 忽略 */ }
  return memHit || fileHit;
}

/** 单元内存缓存统计 */
export function geoMemCacheStats(): { entries: number; max: number; ttlMs: number } {
  return { entries: cellMemCache.size, max: MEM_CACHE_MAX, ttlMs: MEM_CACHE_TTL };
}

/** 清空单元内存缓存（不动磁盘） */
export function clearGeoMemCache(): void {
  cellMemCache.clear();
}

/** 清空磁盘单元缓存（无视 TTL/SWEEP_MAX_FILES 上限）；返回删除文件数 */
export function clearGeoDiskCache(): number {
  const root = geoCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    for (const fp of fs.readdirSync(root)) {
      const fpDir = path.join(root, fp);
      if (!fs.statSync(fpDir).isDirectory()) continue;
      for (const name of fs.readdirSync(fpDir)) {
        if (!name.endsWith('.json')) continue;
        try { fs.unlinkSync(path.join(fpDir, name)); removed++; } catch { /* 忽略 */ }
      }
      // 空目录回收
      try { if (fs.readdirSync(fpDir).length === 0) fs.rmdirSync(fpDir); } catch { /* 忽略 */ }
    }
  } catch { /* 目录不可读 */ }
  cellMemCache.clear(); // 磁盘清空后内存残留无意义，一并清除
  return removed;
}

// ═══════════════════════════════════════
// 磁盘缓存定期清扫（每小时兜底；过期删除 + 容量 LRU，复刻 sweepTileDiskCache）
// ═══════════════════════════════════════

const SWEEP_INTERVAL_MS = 60 * 60 * 1000;
const SWEEP_FIRST_DELAY_MS = 10 * 60 * 1000;
const SWEEP_MAX_FILES = 5000;

/** 清扫过期单元（mtime 超 TTL 即删）+ 容量超限按 mtime LRU 清理；返回删除文件数 */
export function sweepGeoDiskCache(now = Date.now()): number {
  const root = geoCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  let totalBytes = 0;
  const candidates: { p: string; mtime: number; size: number }[] = [];
  try {
    for (const fp of fs.readdirSync(root)) {
      const fpDir = path.join(root, fp);
      if (!fs.statSync(fpDir).isDirectory()) continue;
      for (const name of fs.readdirSync(fpDir)) {
        if (!name.endsWith('.json')) continue;
        const p = path.join(fpDir, name);
        try {
          const st = fs.statSync(p);
          if (now - st.mtimeMs > CELL_TTL_MS) {
            fs.unlinkSync(p);
            removed++;
            if (removed >= SWEEP_MAX_FILES) return removed;
          } else {
            totalBytes += st.size;
            candidates.push({ p, mtime: st.mtimeMs, size: st.size });
          }
        } catch { /* 并发删除等竞态：跳过 */ }
      }
      // 空目录自底向上回收，防目录层级堆积
      try { if (fs.readdirSync(fpDir).length === 0) fs.rmdirSync(fpDir); } catch { /* 忽略 */ }
    }
    // 容量超限：按 mtime 升序（最旧优先）删除至 80% 预算
    if (totalBytes > DISK_CAP_BYTES) {
      candidates.sort((a, b) => a.mtime - b.mtime);
      const target = DISK_CAP_BYTES * 0.8;
      for (const c of candidates) {
        if (totalBytes <= target || removed >= SWEEP_MAX_FILES) break;
        try {
          fs.unlinkSync(c.p);
          totalBytes -= c.size;
          removed++;
        } catch { /* 忽略 */ }
      }
    }
  } catch (err) {
    console.warn('[geo-cache] 磁盘缓存清扫失败:', err);
  }
  return removed;
}

// 定时兜底清扫（unref 不阻塞进程退出）
const sweepTimer = setInterval(() => {
  try { sweepGeoDiskCache(); } catch { /* 定时器异常不冒泡 */ }
}, SWEEP_INTERVAL_MS);
sweepTimer.unref?.();
const firstSweep = setTimeout(() => {
  try { sweepGeoDiskCache(); } catch { /* 同上 */ }
}, SWEEP_FIRST_DELAY_MS);
firstSweep.unref?.();

// ═══════════════════════════════════════
// 测试注入
// ═══════════════════════════════════════

/** 测试清理：清空内存缓存与目录重定向（不删磁盘文件） */
export function clearGeoCacheForTest(): void {
  cellMemCache.clear();
  clearGeoCacheStatsForTest();
  overrideDir = null;
}

/** 停止定时器（测试隔离；生产进程退出由 unref 保证不悬挂） */
export function stopGeoSweepTimer(): void {
  clearInterval(sweepTimer);
  clearTimeout(firstSweep);
}
