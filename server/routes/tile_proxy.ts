/**
 * 地图瓦片服务端代理（客户端零直连；服务端为唯一出站出口）
 *
 * 背景：客户端用户可能没有代理，所有第三方地图服务（高德 / OSM / Esri 卫星 / OpenTopoMap 地形 /
 * Terrarium DEM / nominatim 地理编码 / Open-Meteo 高程）一律收敛到服务端代理，由服务端出站：
 * - 瓦片：服务端 fetch → 图像强校验（PNG 魔数+IHDR / JPEG 魔数，防截断/错误页入库）→ 内存 LRU +
 *   磁盘缓存（24h TTL）→ 按魔数透传 Content-Type（卫星 JPEG 正常返回）+ Cache-Control 86400
 * - 高德瓦片国内直达（街道 style=7 首选；卫星 style=6 为 JPEG），失败逐级降级：街道
 *   高德 → 腾讯街道（rt0-3，JPEG）→ OSM；卫星 高德 → Esri → OSM
 * - topo：高德街道兜底腾讯街道再兜底 OpenTopoMap 三子域（z0-17）；terrarium：AWS S3 公开桶（z0-15）
 * - 高德/腾讯瓦片请求带 Referer（防盗链 WAF 友好，国内直达无 key）；上游全部失败时留痕
 *   聚合失败原因（TILE_PROXY_DEBUG=1 打印逐 URL 详情），发布排查区分 WAF 403/网络不可达/图像异常
 * - geocode：高德 Web 服务（key 服务端读取，客户端零接触）→ nominatim 服务端 fallback，
 *   10min TTL 缓存
 * - elevation：POST /api/dem/elevation 逐点批量转发 Open-Meteo（单次 ≤100 点）
 *
 * 协议约定：
 * - 成功 → 200 + image/png / geocode JSON { lat, lng, displayName, source } / elevation JSON 原样透传
 * - 参数非法 → 400；开关关闭 → 503；上游全部失败 → 404（瓦片）/ 502（elevation）
 *
 * 配置（.env）：
 * - TILE_PROXY_ENABLED=1|0（默认开启；'false' 关闭，前端自动回退直连）
 * - TILE_PROXY_CACHE_DIR=server/data/tile_cache（磁盘缓存根目录）
 * - TILE_OUTBOUND_PROXY_URL：可选出站正向代理（默认空=直连，不依赖任何本地代理；
 *   部署机需经代理出网时配置，undici ProxyAgent 实现）
 * - OVERPROXY_INSECURE=1 时忽略出站 TLS 证书校验（语义同 geo_proxy）
 */

import { Router } from 'express';
import type { Request, Response as ExpressResponse } from 'express';
import fs from 'fs';
import path from 'path';
import https from 'https';
import { URL } from 'url';

export const tileProxyRouter = Router();

import { loadConfig } from '../config_store.ts';
// B3772：高德/腾讯瓦片是 GCJ-02，我们的几何是 WGS84（国内偏移 ~500m ≈ 2 块 z17 瓦片）
import { gcjTileIndexForWgs84, gcjOffsetMeters } from '../tile_datum.ts';

/** 瓦片代理总开关（默认开；TILE_PROXY_ENABLED='false' 时关闭 → 前端回退直连） */
export function isTileProxyEnabled(): boolean {
  return process.env.TILE_PROXY_ENABLED !== 'false';
}

/** 磁盘缓存根目录（可 env 覆盖，默认 server/data/tile_cache） */
export function tileCacheDir(): string {
  return process.env.TILE_PROXY_CACHE_DIR || path.join(process.cwd(), 'server', 'data', 'tile_cache');
}

/**
 * B5063 —— **每块瓦片成功都打一行**是 prod.log 的第二大噪声源。
 *
 * 实测（2026-11-24 单日）：`prod.log` 181,510 行 / 13.4MB，其中
 * `[TileProxy] serve … -> 200 (upstream miss …)` **44,854 行（24.7%）**；
 * 而"出了多少块、命中率多少"已由 `/api/health.tiles` 的结构化计数给出
 * （`cacheMissServed` / `byUpstream`，B4352）——**日志只用于逐块排查**，
 * 那正是 `TILE_PROXY_DEBUG=1` 的语义。
 *
 * 口径：**失败行（404/403）保留**（发布排查关键），**成功出站行改成开关**。
 * 函数内现读 env：模块级常量会让"改 env 测不到"（B4174）。
 */
export function shouldLogTileUpstreamMiss(): boolean {
  return process.env.TILE_PROXY_DEBUG === '1' || process.env.TILE_PROXY_LOG_MISSES === '1';
}

const OSM_SUBDOMAINS = ['a', 'b', 'c'];
const AMAP_STREET_SUBDOMAINS = ['webrd01', 'webrd02', 'webrd03', 'webrd04']; // 高德街道瓦片子域（国内直达，无需 key）
const AMAP_SAT_SUBDOMAINS = ['webst01', 'webst02', 'webst03', 'webst04']; // 高德卫星瓦片子域（style=6 为 JPEG）
const TENCENT_STREET_SUBDOMAINS = ['rt0', 'rt1', 'rt2', 'rt3']; // 腾讯街道瓦片子域（国内备用，JPEG，无需 key）
const AMAP_MIN_Z = 3; // 高德瓦片 z 下限（官方 z3 起）
const AMAP_MAX_Z = 18; // 高德瓦片 z 上限（官方到 z18）
// 瓦片防盗链 Referer（高德/腾讯对无 Referer 的低信誉出口更易触发 WAF 拦截；浏览器行为模拟）
const AMAP_REFERER = 'https://www.amap.com/';
const TENCENT_REFERER = 'https://map.qq.com/';
// 上游失败诊断留痕：TILE_PROXY_DEBUG=1 时打印逐 URL 失败详情（默认仅打印聚合摘要）
const TILE_PROXY_DEBUG = process.env.TILE_PROXY_DEBUG === '1';
const TILE_TIMEOUT = 10_000; // 单上游瓦片超时
const GEOCODE_TIMEOUT = 8_000;
const MAX_TILE_BYTES = 5 * 1024 * 1024; // 单瓦片防御上限（正常瓦片 ≤ 500KB）
const TILE_TTL = 24 * 60 * 60 * 1000; // 瓦片缓存 24h（磁盘 TTL 按 mtime 判定）
const MEM_CACHE_MAX = 1000; // 内存缓存 LRU 上限
const MAX_Z = 22; // 瓦片 z 上限（OSM 实际瓦片到 19-22）
// 用浏览器 UA：部分瓦片服务的 WAF 拒非浏览器 UA
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
/** 瓦片 URL 精简（截断长查询参数，仅用于诊断日志） */
function shortTileUrl(u: string): string {
  try {
    const parsed = new URL(u);
    return `${parsed.host}${parsed.pathname}${parsed.search.slice(0, 40)}`;
  } catch {
    return u.slice(0, 72);
  }
}
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** 最小合法 PNG：8 签名 + IHDR chunk(4+4+13+4) + IEND chunk(4+4+0+4) = 45 字节 */
const PNG_MIN_BYTES = 45;
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]); // JPEG SOI 魔数（高德/Esri 卫星瓦片为 JPEG）
/** 最小合法 JPEG：SOI(2) + 段头(2) + 数据起始 = 8 字节足够排除空响应/错误页 */
const JPEG_MIN_BYTES = 8;

/** 瓦片可接受图像格式（按图层：osm/topo/terrarium 仅 PNG；satellite 含 JPEG 卫星图） */
type TileFormat = 'png' | 'jpeg';

/** PNG 头校验（16 字节：魔数 + IHDR chunk 结构；供完整校验与磁盘头判定复用） */
function isPngHead(buf: Buffer): boolean {
  if (!buf.subarray(0, 8).equals(PNG_MAGIC)) return false;
  if (buf.readUInt32BE(8) !== 13) return false; // IHDR chunk 数据区固定 13 字节
  return buf.subarray(12, 16).toString('latin1') === 'IHDR';
}

/**
 * PNG 校验（加强版）：魔数 + IHDR chunk 结构检查。
 * 仅 8 字节魔数不足以拦截截断/伪造文件（如 19 字节截断 PNG 曾入库）；损坏文件一律不缓存。
 */
export function isValidPng(buf: Buffer): boolean {
  if (buf.length < PNG_MIN_BYTES) return false;
  return isPngHead(buf);
}

/** JPEG 校验：SOI 魔数 + 最小长度（卫星瓦片为 JPEG，防 HTML 错误页/截断文件混入） */
function isValidJpeg(buf: Buffer): boolean {
  if (buf.length < JPEG_MIN_BYTES) return false;
  return buf.subarray(0, 3).equals(JPEG_MAGIC);
}

/** 按图层可接受格式集合校验（satellite 同时接受 PNG/JPEG，其余层仅 PNG） */
function isValidImage(buf: Buffer, formats: TileFormat[]): boolean {
  return formats.some(f => (f === 'png' ? isValidPng(buf) : isValidJpeg(buf)));
}

/** 轻量磁盘瓦片损坏判定（仅读头字节；截断/非目标格式/伪造头均视为损坏） */
function isTileFileCorrupt(p: string, formats: TileFormat[]): boolean {
  try {
    const fd = fs.openSync(p, 'r');
    try {
      const need = formats.includes('png') ? 16 : 3; // PNG 需 IHDR chunk 校验；JPEG 仅 SOI 魔数
      const buf = Buffer.alloc(need);
      if (fs.readSync(fd, buf, 0, need, 0) < need) return true;
      if (formats.includes('png') && isPngHead(buf)) return false;
      if (formats.includes('jpeg') && buf.subarray(0, 3).equals(JPEG_MAGIC)) return false;
      return true;
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return true;
  }
}

// ═══════════════════════════════════════
// 出站请求（可替换：测试注入 / insecure 模式）
// ═══════════════════════════════════════

type OutboundFetch = (url: string, init: RequestInit) => Promise<Response>;

/** 直连 fetch（undici 原生 fetch 不读 HTTPS_PROXY/HTTP_PROXY 环境变量——
 *  部署机全局代理不稳定时，瓦片代理出站直连上游（S3/OSM/Esri 公网可达），
 *  避免代理抖动导致 404/502。TILE_OUTBOUND_PROXY_URL 显式配置时仍走代理。 */
/**
 * B3631 — **瓦片出站必须显式直连**（否则被 `setGlobalDispatcher(ProxyAgent)` 劫持）。
 *
 * 实测（2026-10-24，同一块瓦片 z12/3360/1602，本机 `HTTPS_PROXY=http://127.0.0.1:7897`）：
 *   · 经代理（server.ts 全局 ProxyAgent）：**748ms/块**（首块 2,967ms），36 块冷取 **9.7s**；
 *   · 直连（per-request `dispatcher: new Agent()`）：**43ms p50**，36 块冷取 **0.6–2s**。
 * 原注释以为"tile_proxy 的 outbound 自带 dispatcher"——**不成立**：未配 `TILE_OUTBOUND_PROXY_URL` 时
 * 走的是全局 fetch，被 `server.ts` 的 ProxyAgent 覆盖（与 B2455 在 dem_proxy 踩到的坑同型）。
 * 现在与 dem_proxy 一致：自己持有一个 `Agent` 并在每次请求显式带上。
 */
let tileDirectAgent: unknown = null;
async function directOutbound(url: string, init: RequestInit): Promise<Response> {
  const undici = await import('undici');
  if (!tileDirectAgent) tileDirectAgent = new undici.Agent({ connect: { timeout: 10_000 } });
  const merged = { ...init, dispatcher: tileDirectAgent } as RequestInit & { dispatcher: unknown };
  return (undici.fetch as unknown as (u: string, i?: unknown) => Promise<Response>)(url, merged);
}
/** 测试注入用的占位默认值（未注入时用 directOutbound 直连） */
let outbound: OutboundFetch = directOutbound;
if (process.env.OVERPROXY_INSECURE === '1') {
  console.warn('[tile-proxy] ⚠ OVERPROXY_INSECURE=1：忽略出站 TLS 证书校验（仅限受限网络诊断用）');
  outbound = insecureHttpsFetch;
}

// 可选出站正向代理（TILE_OUTBOUND_PROXY_URL）：生产默认直连，不依赖任何本地代理；
// 部署机需经正向代理出网时配置（如 http://proxy.example.com:8080）。undici 动态加载异步生效，
// 加载失败仅告警并继续直连。与 OVERPROXY_INSECURE 同时配置时以代理为准（不忽略证书）。
let outboundTestLocked = false; // 测试注入后禁止代理异步覆盖
const outboundProxyUrl = (process.env.TILE_OUTBOUND_PROXY_URL || '').trim();
if (outboundProxyUrl) {
  import('undici')
    .then(({ ProxyAgent }) => {
      if (outboundTestLocked) return;
      const agent = new ProxyAgent(outboundProxyUrl);
      outbound = (url, init) => {
        const merged = { ...init, dispatcher: agent } as RequestInit & { dispatcher: unknown };
        return (globalThis.fetch as unknown as OutboundFetch)(url, merged);
      };
      console.warn(`[tile-proxy] 出站已启用正向代理 ${outboundProxyUrl}`);
    })
    .catch((e: unknown) => {
      console.warn('[tile-proxy] ⚠ undici 加载失败，忽略 TILE_OUTBOUND_PROXY_URL 继续直连:', (e as Error)?.message);
    });
}

// 启动可观测性（发布门禁依赖）：瓦片代理开关/出站方式/缓存目录留痕
console.log(
  `[TileProxy] enabled=${isTileProxyEnabled()}, outbound=${outboundProxyUrl || '直连'}, cacheDir=${tileCacheDir()}`
);

/** 测试注入出站实现（命名带 Tile 前缀，避免与 geo_proxy 的 setOutboundForTest 重名） */
export function setTileOutboundForTest(fn: OutboundFetch): void {
  outboundTestLocked = true;
  outbound = fn;
}

/** B3631：读取当前出站实现（测试用——验证它是否免疫全局 ProxyAgent 劫持） */
export function tileOutboundForTest(): OutboundFetch {
  return outbound;
}

/** https.request 实现的 fetch 替代（rejectUnauthorized=false；支持 arrayBuffer/json/text） */
function insecureHttpsFetch(url: string, init: RequestInit): Promise<Response> {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const body = typeof init.body === 'string' ? init.body : undefined;
    const req = https.request({
      hostname: u.hostname,
      port: u.port || 443,
      path: u.pathname + u.search,
      method: init.method || 'GET',
      headers: {
        ...(init.headers as Record<string, string>),
        'Content-Length': body ? Buffer.byteLength(body) : 0,
      },
      rejectUnauthorized: false,
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on('data', (c: Buffer) => {
        size += c.length;
        if (size > MAX_TILE_BYTES) {
          req.destroy();
          reject(new Error('响应超过 5MB 上限'));
          return;
        }
        chunks.push(c);
      });
      res.on('end', () => {
        const buf = Buffer.concat(chunks);
        const status = res.statusCode ?? 0;
        const parsed = { ok: status >= 200 && status < 300, status } as Response;
        (parsed as any).arrayBuffer = async () =>
          buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
        (parsed as any).json = async () => JSON.parse(buf.toString('utf8'));
        (parsed as any).text = async () => buf.toString('utf8');
        resolve(parsed);
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

// ═══════════════════════════════════════
// 内存缓存（LRU：Map 重插保持尾序，超限删头部；瓦片 24h / geocode 10min）
// ═══════════════════════════════════════

const tileMemCache = new Map<string, { data: unknown; ts: number }>();
const geocodeCache = new Map<string, { data: unknown; ts: number }>();

/** 测试清理（防缓存跨用例泄漏） */
export function clearTileProxyCache(): void {
  tileMemCache.clear();
  geocodeCache.clear();
}

function cacheGet(map: Map<string, { data: unknown; ts: number }>, key: string, ttl: number): unknown | null {
  const entry = map.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > ttl) {
    map.delete(key);
    return null;
  }
  return entry.data;
}

function cacheSet(map: Map<string, { data: unknown; ts: number }>, key: string, data: unknown, max: number): void {
  if (map.has(key)) map.delete(key); // 重插保持 LRU 尾序
  map.set(key, { data, ts: Date.now() });
  while (map.size > max) {
    const first = map.keys().next().value;
    if (first === undefined) break;
    map.delete(first);
  }
}

// ═══════════════════════════════════════
// 磁盘瓦片缓存（{cache_dir}/{layer}/{z}/{x}/{y}.png，24h TTL 按 mtime）
// ═══════════════════════════════════════

/**
 * B3772b — **缓存键必须带"口径版本"**。
 *
 * 2026-10-27 给高德/腾讯瓦片加了 GCJ-02 索引换算（同一个 `layer/z/x/y` 请求，现在返回的是
 * **另一张上游瓦片**）。而磁盘/内存缓存键仍是 `layer:z/x/y` → 部署后 24h 内还会继续吐旧错位瓦片，
 * 于是"改了但看不出变化"（B3387 引擎缓存版本闸门踩过一次同款）。
 */
const TILE_CACHE_VERSION = 2;

function diskTilePath(layer: string, z: number, x: number, y: number): string {
  return path.join(tileCacheDir(), `v${TILE_CACHE_VERSION}`, layer, String(z), String(x), `${y}.png`);
}

function readDiskTile(p: string, formats: TileFormat[]): Buffer | null {
  try {
    if (!fs.existsSync(p)) return null;
    const st = fs.statSync(p);
    if (Date.now() - st.mtimeMs > TILE_TTL) {
      fs.unlinkSync(p); // 过期直接清理
      return null;
    }
    const buf = fs.readFileSync(p);
    if (!isValidImage(buf, formats)) {
      fs.unlinkSync(p); // 损坏（截断/伪造）文件不入内存缓存，删除后重新拉取
      return null;
    }
    return buf;
  } catch {
    return null;
  }
}

function writeDiskTile(p: string, buf: Buffer): void {
  try {
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, buf);
  } catch {
    // 磁盘写失败仅降级（内存缓存仍可用），不阻断响应
  }
}

// ═══════════════════════════════════════
// 磁盘瓦片缓存定期清扫（除请求路径惰性删除外，定时兜底防磁盘无限增长）
// ═══════════════════════════════════════

const SWEEP_INTERVAL_MS = 60 * 60 * 1000; // 每小时兜底扫一遍
const SWEEP_FIRST_DELAY_MS = 10 * 60 * 1000; // 启动延迟 10min 首扫（避开首次缓存落盘窗口）
const SWEEP_MAX_FILES = 2000; // 单轮最多清理文件数（防超大目录长时间阻塞 IO）

/**
 * 清扫过期瓦片（mtime 超过 TILE_TTL 即删，含空目录自底向上回收）；返回删除文件数。
 * 供每小时定时与测试调用。
 */
export function sweepTileDiskCache(now = Date.now()): number {
  const root = tileCacheDir();
  if (!fs.existsSync(root)) return 0;
  const cutoff = now - TILE_TTL;
  let removed = 0;
  try {
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            const p = path.join(xDir, name);
            try {
              const st = fs.statSync(p);
              if (st.mtimeMs < cutoff || isTileFileCorrupt(p, LAYER_FORMATS[layer as TileLayer] ?? ['png'])) {
                fs.unlinkSync(p); // 过期或损坏（截断/伪造）一并清理
                removed++;
                if (removed >= SWEEP_MAX_FILES) return removed;
              }
            } catch { /* 并发删除等竞态：跳过 */ }
          }
          // 空目录自底向上回收，防目录层级堆积
          try { if (fs.readdirSync(xDir).length === 0) fs.rmdirSync(xDir); } catch { /* 忽略 */ }
        }
        try { if (fs.readdirSync(zDir).length === 0) fs.rmdirSync(zDir); } catch { /* 忽略 */ }
      }
      try { if (fs.readdirSync(layerDir).length === 0) fs.rmdirSync(layerDir); } catch { /* 忽略 */ }
    }
  } catch (err) {
    console.warn('[tile-proxy] 磁盘缓存清扫失败:', err);
  }
  return removed;
}

// ═══════════════════════════════════════
// 缓存管理面板（内存统计 / 内存清空 / 磁盘统计 / 磁盘清空）
// ═══════════════════════════════════════

/** 内存缓存统计（瓦片 + geocode 两表，共享 LRU 上限） */
export function tileMemCacheStats(): { tileEntries: number; geocodeEntries: number; max: number } {
  return { tileEntries: tileMemCache.size, geocodeEntries: geocodeCache.size, max: MEM_CACHE_MAX };
}

/** 清空内存缓存（瓦片 + geocode；不动磁盘） */
export function clearTileMemCaches(): void {
  tileMemCache.clear();
  geocodeCache.clear();
}

/** 磁盘瓦片缓存统计（递归遍历：文件数 + 总字节） */
export function tileDiskStats(): { files: number; bytes: number } {
  const root = tileCacheDir();
  const out = { files: 0, bytes: 0 };
  if (!fs.existsSync(root)) return out;
  try {
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            try {
              const st = fs.statSync(path.join(xDir, name));
              out.files++;
              out.bytes += st.size;
            } catch { /* 并发删除等竞态：跳过 */ }
          }
        }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  return out;
}

/** 枚举磁盘瓦片（mtime 新→旧，limit 截断；key 复用内存缓存格式 `${layer}:${z}/${x}/${y}`） */
export function listTileDiskEntries(limit = 1000): { key: string; bytes: number; mtimeMs: number }[] {
  const root = tileCacheDir();
  const out: { key: string; bytes: number; mtimeMs: number }[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            try {
              const st = fs.statSync(path.join(xDir, name));
              out.push({
                key: `${layer}:${z}/${x}/${name.replace(/\.png$/, '')}`,
                bytes: st.size,
                mtimeMs: st.mtimeMs,
              });
            } catch { /* 并发删除等竞态：跳过 */ }
          }
        }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out.slice(0, limit);
}

/** 删除单个瓦片（key 格式 `${layer}:${z}/${x}/${y}`，磁盘 + 内存同步清除）；返回是否命中 */
export function deleteTileDiskEntry(key: string): boolean {
  const idx = key.indexOf(':');
  if (idx <= 0) return false;
  const layer = key.slice(0, idx) as TileLayer;
  const [z, x, y] = key.slice(idx + 1).split('/').map(Number);
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  let hit = false;
  try {
    const p = diskTilePath(layer, z, x, y);
    if (fs.existsSync(p)) { fs.unlinkSync(p); hit = true; }
  } catch { /* 忽略 */ }
  if (tileMemCache.delete(key)) hit = true;
  return hit;
}

/** 清空磁盘瓦片缓存（无视 TTL，含空目录自底向上回收 + 内存同步清空）；返回删除文件数 */
export function clearTileDiskCache(): number {
  const root = tileCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            try { fs.unlinkSync(path.join(xDir, name)); removed++; } catch { /* 忽略 */ }
          }
          // 空目录自底向上回收，防目录层级堆积
          try { if (fs.readdirSync(xDir).length === 0) fs.rmdirSync(xDir); } catch { /* 忽略 */ }
        }
        try { if (fs.readdirSync(zDir).length === 0) fs.rmdirSync(zDir); } catch { /* 忽略 */ }
      }
      try { if (fs.readdirSync(layerDir).length === 0) fs.rmdirSync(layerDir); } catch { /* 忽略 */ }
    }
  } catch { /* 目录不可读 */ }
  tileMemCache.clear();
  geocodeCache.clear();
  return removed;
}

// 定时兜底清扫（unref 不阻塞进程退出）
const sweepTimer = setInterval(() => { sweepTileDiskCache(); }, SWEEP_INTERVAL_MS);
sweepTimer.unref?.();
const firstSweep = setTimeout(() => { sweepTileDiskCache(); }, SWEEP_FIRST_DELAY_MS);
firstSweep.unref?.();

// ═══════════════════════════════════════
// 瓦片抓取核心
// ═══════════════════════════════════════

/** 按上游域名选择防盗链 Referer（高德/腾讯瓦片；模拟浏览器行为，其余上游不带） */
function refererFor(url: string): string | undefined {
  if (url.includes('autonavi.com')) return AMAP_REFERER;
  if (url.includes('gtimg.com')) return TENCENT_REFERER;
  return undefined;
}

/**
 * 依次尝试上游 URL，按图层格式校验通过即返回（防上游 HTML 错误页被缓存）。
 * 全部失败时留痕：默认聚合摘要（失败原因分组计数）；TILE_PROXY_DEBUG=1 打印逐 URL 明细
 * （发布排查区分 WAF 403 / 网络不可达 / 图像校验失败）。
 */
/** B4391b：同桶多入口的单跳 cap（默认 3500ms；<=0 表示沿用 TILE_TIMEOUT） */
function tileAliasTimeoutMs(): number {
  const n = Number(process.env.TILE_ALIAS_TIMEOUT_MS ?? 3500);
  return Number.isFinite(n) && n > 0 ? n : TILE_TIMEOUT;
}

async function fetchTileRaw(urls: string[], formats: TileFormat[], out?: { upstream?: string }): Promise<Buffer | null> {
  const diag: string[] = [];
  // B3631：跳过"正在冷却"的上游源（全都在冷却时不跳，必须有人试）
  const coolCount = urls.filter((u) => isHostCooling(u)).length;
  const tryUrl = coolCount > 0 && coolCount < urls.length ? urls.filter((u) => !isHostCooling(u)) : urls;
  /**
   * 单上游尝试（B4391b 提取）：把超时作为参数，便于对"同桶多入口"使用更短的 cap。
   */
  const attemptTile = async (url: string, timeoutMs: number): Promise<Buffer | null> => {
    const tag = shortTileUrl(url);
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      const headers: Record<string, string> = { 'User-Agent': UA };
      const ref = refererFor(url);
      if (ref) headers['Referer'] = ref;
      // B1629: 天地图节流——冷却期内跳过该 host（不打上游防封禁升级）
      if (isTiandituUrl(url) && !(await tiandituAcquire(url))) {
        diag.push(`${tag} 节流冷却跳过`);
        return null;
      }
      let resp: Response;
      const tAttempt = Date.now();
      try {
        resp = await outbound(url, { method: 'GET', headers, signal: controller.signal });
      } finally {
        clearTimeout(timeoutId);
      }
      // B3631：诊断——逐跳耗时（TILE_PROXY_DEBUG=1 才打印，避免日志洪峰）
      if (process.env.TILE_PROXY_DEBUG === '1') {
        console.log(`[TileProxy][debug] ${tag} ${resp.status} ${Date.now() - tAttempt}ms`);
      }
      tiandituRecord(url, resp.status); // B1629: 418/403 指数退避，2xx 清零
      recordHostResult(url, resp.status); // B3631：通用源健康（失败冷却，2xx 清零）
      if (!resp.ok) {
        // B1630: 天地图 418=WAF IP 级拦截（非 key 问题）——提取 WAF 事件 ID 供解封排查
        if (isTiandituUrl(url) && resp.status === 418) {
          try {
            const wafBody = await resp.text();
            const evMatch = wafBody.match(/\d{2}-[a-z]+-\d+-\d{14}-[a-z0-9]+/i);
            console.warn(`[TileProxy] 天地图 WAF 拦截（IP 级，非 key 问题）事件ID: ${evMatch?.[0] ?? '(未提取到)'} —— 解除途径：等待 WAF 冷却/联系天地图解封/TILE_OUTBOUND_PROXY_URL 换出口 IP`);
          } catch { /* body 读取失败不影响主流程 */ }
        }
        diag.push(`${tag} HTTP ${resp.status}`);
        return null;
      }
      const buf = Buffer.from(await resp.arrayBuffer());
      if (buf.length > MAX_TILE_BYTES) {
        diag.push(`${tag} 超限 ${buf.length}B`);
        return null; // 单瓦片防御上限（防上游异常响应入库）
      }
      if (isValidImage(buf, formats)) {
        // B3772c：**哪一家真的供了这张图**必须能回答——排查"龙脉与影像贴合差"时，
        // 我先猜是高德供的，结果实测自家瓦片既不匹配高德也不匹配 Esri（天地图在链里但看不见）。
        if (out) { try { out.upstream = new URL(url).host; } catch { out.upstream = tag; } }
        return buf;
      }
      diag.push(`${tag} 图像校验失败 ${buf.length}B`);
    } catch (e) {
      recordHostNetworkError(url); // B3631：网络异常也冷却（避免每块都等超时）
      diag.push(`${tag} 异常 ${(e as Error)?.message ?? String(e)}`);
    }
    return null;
  };

  /**
   * B4391b —— **同桶多入口用更短的 cap**。
   *
   * 实测（本机冷瓦片，`/api/tiles/terrarium/*`）：3.0 / 4.7 / 8.3 / 9.0 / 12.0 / 13.9s，
   * 而单镜像真实耗时只有 **2.0–2.9s** ⇒ 8–14s 是"串行 × 单跳 10s 超时"叠出来的。
   * terrarium 的三个 URL 是**同一个 S3 桶的不同入口**（成败高度相关），
   * 因此对这种族把单跳 cap 调到 `TILE_ALIAS_TIMEOUT_MS`（默认 3500ms）：
   *   · 正常瓦片（≤3.5s）**行为完全不变**（不会多发出站）；
   *   · 挂住的入口 3.5s 就放弃，最坏 3×3.5=10.5s（原来 3×10=30s）。
   */
  const isAliasFamily = tryUrl.length > 1 && tryUrl.every((u) => /elevation-tiles-prod|s3\.amazonaws\.com\/elevation-tiles-prod/.test(u));
  const perAttemptTimeout = isAliasFamily ? tileAliasTimeoutMs() : TILE_TIMEOUT;
  for (const url of tryUrl) {
    const buf = await attemptTile(url, perAttemptTimeout);
    if (buf) return buf;
  }
  const reasonOf = (d: string): string => {
    const m = d.match(/HTTP \d+/);
    if (m) return m[0];
    if (d.includes('图像校验失败')) return '图像校验失败';
    if (d.includes('超限')) return '超限';
    return '网络异常/超时';
  };
  const stats = new Map<string, number>();
  for (const d of diag) stats.set(reasonOf(d), (stats.get(reasonOf(d)) ?? 0) + 1);
  console.warn(`[tile-proxy] 上游全部失败（${urls.length} 源）: ${[...stats.entries()].map(([r, n]) => `${r}×${n}`).join(', ')}`);
  if (TILE_PROXY_DEBUG) {
    for (const d of diag) console.warn(`  [tile-proxy]   - ${d}`);
  }
  return null;
}

type TileLayer = 'osm' | 'satellite' | 'topo' | 'terrarium';

/** 各图层可接受瓦片格式（卫星含 JPEG；其余仅 PNG） */
const LAYER_FORMATS: Record<TileLayer, TileFormat[]> = {
  // osm/topo 含 JPEG：腾讯街道兜底（styleid=1 为 JPEG 流）与卫星层 JPEG 透传同机制
  osm: ['png', 'jpeg'],
  satellite: ['jpeg', 'png'],
  topo: ['png', 'jpeg'],
  terrarium: ['png'],
};

/** 高德街道瓦片（style=7，国内直达、无需 key；官方 z3-18，范围外返回空走后续上游） */
function amapStreetUrls(z: number, x: number, y: number): string[] {
  if (z < AMAP_MIN_Z || z > AMAP_MAX_Z) return [];
  return AMAP_STREET_SUBDOMAINS.map(
    s => `https://${s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=7&x=${x}&y=${y}&z=${z}`,
  );
}

/** 高德卫星瓦片（style=6 影像，JPEG；官方 z3-18，范围外返回空走后续上游） */
function amapSatUrls(z: number, x: number, y: number): string[] {
  if (z < AMAP_MIN_Z || z > AMAP_MAX_Z) return [];
  return AMAP_SAT_SUBDOMAINS.map(
    s => `https://${s}.is.autonavi.com/appmaptile?style=6&x=${x}&y=${y}&z=${z}`,
  );
}

/** 腾讯街道瓦片（styleid=1，JPEG；国内备用兜底，无需 key；坐标系与高德一致，z 范围同 3-18） */
function tencentStreetUrls(z: number, x: number, y: number): string[] {
  if (z < AMAP_MIN_Z || z > AMAP_MAX_Z) return [];
  return TENCENT_STREET_SUBDOMAINS.map(
    s => `https://${s}.map.gtimg.com/tile?z=${z}&x=${x}&y=${y}&styleid=1`,
  );
}

/**
 * 地图源策略（管理员后台控制，读取 config.json map 节点）:
 * - china: 强制国内源优先（高德→腾讯→OSM/Esri 兜底）
 * - global: 强制全球源优先（OSM/Esri 在前，国内仅作最后一环兜底）
 * - auto（默认）: 现有行为——国内优先自动降级（= china 语义，发布默认）
 */
export type TileSourcePref = 'auto' | 'china' | 'global';

const TOPO_SUBDOMAINS = ['a', 'b', 'c'];
const TERRARIUM_TILE_URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium';
/**
 * B1000：terrarium 多镜像（**实测均 200**，2026-09-16 于开发机逐条验证）。
 * 由来：生产 stderr 反复出现 `[tile-proxy] 上游全部失败（1 源）` + `serve terrarium … -> 404`，
 * 根因是**生产主机出站**到 `s3.amazonaws.com` 的链路失败（同一 URL 在本机返回 200），
 * 单源配置下无故障转移 ⇒ 地形瓦片全 404 ⇒ 客户端退回**合成 DEM**（阴宅地形/寻龙精度受损）。
 * 三端点解析到不同 AWS 边缘/区域入口（path-style / vhost / 区域 endpoint），互为兜底。
 */
const TERRARIUM_TILE_URLS = [
  TERRARIUM_TILE_URL,
  'https://elevation-tiles-prod.s3.amazonaws.com/terrarium',
  'https://elevation-tiles-prod.s3.us-east-1.amazonaws.com/terrarium',
];
/** 天地图子域（t0-t7 取前四，官方推荐轮询） */
const TIANDITU_HOSTS = ['t0', 't1', 't2', 't3'];

/**
 * 天地图 key（2026-09 用户接入；仅服务端持有，同高德 key 红线：不出现在浏览器网络栈）。
 * 优先级：config.json map.tiandituKey > 环境变量 TIANDITU_KEY > 空（不入上游链）。
 */
export function readTiandituKey(): string {
  try {
    const k = loadConfig().map?.tiandituKey;
    if (k) return k;
  } catch { /* config 读取失败走 env 兜底 */ }
  return process.env.TIANDITU_KEY || '';
}

/** 天地图 DataServer 上游（未配 key 返回空数组——零行为变化，不产生无效出站尝试） */
function tiandituUrls(t: string, z: number, x: number, y: number): string[] {
  const tk = readTiandituKey();
  if (!tk) return [];
  return TIANDITU_HOSTS.map(h => `https://${h}.tianditu.gov.cn/DataServer?T=${t}&x=${x}&y=${y}&l=${z}&tk=${tk}`);
}

/**
 * B1629 天地图出站节流器（频率限制 + WAF 拦截退避）
 *
 * 背景（用户提醒 20261009）：天地图对个人/企业 key 有 QPS 限制，超限返回 418，
 * 持续高频会升级为 key 封禁；WAF 类 403 同理。处理策略：
 * 1. 每 host 最小间隔 100ms（≈10 QPS/host，四子域轮询总吞吐足够瓦片场景且远低于限流线）；
 * 2. 同 host 请求串行排队（消瞬时并发尖峰）；
 * 3. 418（key 校验失败/超限）→ 该 host 冷却 60s，连续异常指数退避至 10min——冷却期内
 *    直接跳过该 host 不打上游（防撞墙升级封禁），其余 host 正常轮询；
 * 4. 403（WAF 拦截）同 418 处理（key 有效但行为被拒，同样须退避观察）。
 * 仅作用于 *.tianditu.gov.cn，其它上游零影响。可测（resetTiandituThrottleForTest）。
 */
// B3701：**节流间隔可配置 + 状态可见**。
// 由来（B3700 实测）：卫星贴图合成"用时 6,901ms（取图 6,897 + 绘制 4）"——绘制只 4ms，
// 全部卡在取图；而服务端对天地图是**单 host 队列 + 每块至少 100ms 间隔**（36-40 块 ≈ 6.8s，与实测吻合）。
// 这个 100ms 是为避免 418/WAF 封禁而设的保守值，**不该由我单方面调**（key 的 QPS 额度在用户手上）：
// 因此把它做成可配置（默认行为不变），并把节流/冷却状态放进 `/api/health.tileUpstream`，让持有 key 的人看着数据决定。
const TIANDITU_MIN_INTERVAL_MS = Number(process.env.TIANDITU_MIN_INTERVAL_MS ?? 100);
const TIANDITU_BASE_COOLDOWN_MS = 60_000;
const TIANDITU_MAX_COOLDOWN_MS = 600_000;

interface TiandituHostState {
  queue: Promise<void>;
  lastAt: number;
  cooldownUntil: number;
  consecutiveRejects: number;
}

const tiandituHostState = new Map<string, TiandituHostState>();

function tiandituStateOf(host: string): TiandituHostState {
  let st = tiandituHostState.get(host);
  if (!st) {
    st = { queue: Promise.resolve(), lastAt: 0, cooldownUntil: 0, consecutiveRejects: 0 };
    tiandituHostState.set(host, st);
  }
  return st;
}

/**
 * B3631 — **上游源健康冷却（通用）**：某个 host 连续失败时，短时间内跳过它，
 * 避免每块瓦片都为"注定失败的那一跳"白付 150–600ms。
 *
 * 实测（2026-10-24，同一块瓦片 z12/3360/1602）：
 *   高德卫星 `webst02` **150ms / 32,279B（命中）**；天地图 `img_w` **403（WAF）171ms**；Esri **435ms / 16,716B**。
 *   而走代理冷取 36 块 p50 **825ms**、p90 3,386ms —— 差异就来自"失败源照样每块都试一遍"。
 * 规则：403/418/429 → 60s 冷却；5xx/网络异常 → 30s；2xx → 立即清零。
 * **兜底语义不变**：若整条链的 host 都在冷却，则不跳过（必须有人试），只在部分源冷却时才省那一跳。
 */
const HOST_COOLDOWN_BLOCK_MS = 60_000;
const HOST_COOLDOWN_SOFT_MS = 30_000;
interface HostHealth { fails: number; until: number }
const hostHealth = new Map<string, HostHealth>();

function hostOf(url: string): string {
  try { return new URL(url).host; } catch { return url; }
}

export function resetTileHostHealthForTest(): void { hostHealth.clear(); }

/** 冷却中的 host 数（诊断/测试用） */
export function tileHostCooldownCountForTest(): number {
  const now = Date.now();
  let n = 0;
  for (const st of hostHealth.values()) if (st.until > now) n += 1;
  return n;
}

function isHostCooling(url: string): boolean {
  const st = hostHealth.get(hostOf(url));
  return !!st && st.until > Date.now();
}

function recordHostResult(url: string, status: number): void {
  const host = hostOf(url);
  const st = hostHealth.get(host) ?? { fails: 0, until: 0 };
  if (status >= 200 && status < 300) {
    hostHealth.delete(host);
    return;
  }
  const blocked = status === 403 || status === 418 || status === 429;
  st.fails += 1;
  st.until = Date.now() + (blocked ? HOST_COOLDOWN_BLOCK_MS : HOST_COOLDOWN_SOFT_MS);
  hostHealth.set(host, st);
}

function recordHostNetworkError(url: string): void {
  const st = hostHealth.get(hostOf(url)) ?? { fails: 0, until: 0 };
  st.fails += 1;
  st.until = Date.now() + HOST_COOLDOWN_SOFT_MS;
  hostHealth.set(hostOf(url), st);
}

function isTiandituUrl(url: string): boolean {
  return url.includes('.tianditu.gov.cn/');
}

/** 天地图请求排队+节流：冷却期返回 false（调用方跳过该 host）；否则等队列到位返回 true */
function tiandituAcquire(url: string): Promise<boolean> {
  const host = url.match(/https:\/\/([^.]+)\.tianditu\.gov\.cn\//)?.[1] ?? 't0';
  const st = tiandituStateOf(host);
  if (Date.now() < st.cooldownUntil) return Promise.resolve(false);
  const job = st.queue.then(async () => {
    const wait = st.lastAt + TIANDITU_MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    st.lastAt = Date.now();
  });
  st.queue = job.catch(() => {});
  return job.then(() => Date.now() >= st.cooldownUntil ? true : false);
}

/** 天地图响应打点：418/403 → 指数退避冷却；2xx → 清零 */
function tiandituRecord(url: string, status: number): void {
  if (!isTiandituUrl(url)) return;
  const host = url.match(/https:\/\/([^.]+)\.tianditu\.gov\.cn\//)?.[1] ?? 't0';
  const st = tiandituStateOf(host);
  if (status === 418 || status === 403) {
    st.consecutiveRejects += 1;
    const cd = Math.min(TIANDITU_BASE_COOLDOWN_MS * 2 ** (st.consecutiveRejects - 1), TIANDITU_MAX_COOLDOWN_MS);
    st.cooldownUntil = Date.now() + cd;
  } else if (status >= 200 && status < 300) {
    st.consecutiveRejects = 0;
    st.cooldownUntil = 0;
  }
}

/**
 * B3701：天地图节流/冷却状态快照（只读、不联网、不含 key）——放进 `/api/health.tileUpstream`。
 * `queuedHosts` 说明当前有几个 host 在排队；`cooldownHosts` 说明被 WAF 挡过、正在退避。
 */
export function tiandituThrottleStatus(): {
  minIntervalMs: number;
  hosts: number;
  queuedHosts: number;
  cooldownHosts: number;
  maxConsecutiveRejects: number;
} {
  let queued = 0;
  let cooling = 0;
  let maxRejects = 0;
  const now = Date.now();
  for (const st of tiandituHostState.values()) {
    if (st.cooldownUntil > now) cooling += 1;
    if (st.lastAt > 0) queued += 1;
    maxRejects = Math.max(maxRejects, st.consecutiveRejects);
  }
  return {
    minIntervalMs: Math.max(0, Number.isFinite(TIANDITU_MIN_INTERVAL_MS) ? TIANDITU_MIN_INTERVAL_MS : 100),
    hosts: TIANDITU_HOSTS.length,
    queuedHosts: queued,
    cooldownHosts: cooling,
    maxConsecutiveRejects: maxRejects,
  };
}

/** 测试隔离 */
export function resetTiandituThrottleForTest(): void {
  tiandituHostState.clear();
}

/** 读取当前瓦片源策略（实时读 config，不缓存——后台保存即刻生效） */
export function currentTileSourcePref(layer: TileLayer): TileSourcePref {
  try {
    const m = loadConfig().map;
    if (!m) return 'auto';
    if (layer === 'satellite') return m.satelliteSource ?? 'auto';
    return m.tileSource ?? 'auto';
  } catch {
    return 'auto';
  }
}

/** 按源策略构建图层上游链（china=国内优先；global=全球优先，国内兜底；auto=现有国内优先） */
function buildUrlsWithPref(layer: TileLayer, z: number, x: number, y: number): string[] {
  // B3772：**高德/腾讯是 GCJ-02**（国内偏移 ~500m ≈ z17 两块瓦片），天地图/Esri/OSM 是 WGS84。
  // 我们的几何（DEM/OSM/龙脉）全是 WGS84 ⇒ 请求前两类时把索引换算到 GCJ-02 网格，
  // 否则「龙脉与卫星图贴合差」会一直有一层整体错位（B3741 修的是 UV 拉伸，这里是坐标系）。
  const gcj = gcjTileIndexForWgs84(z, x, y);
  const amapSt = () => amapStreetUrls(z, gcj.x, gcj.y);
  const tencentSt = () => tencentStreetUrls(z, gcj.x, gcj.y);
  const osmAll = () => OSM_SUBDOMAINS.map(s => `https://${s}.tile.openstreetmap.org/${z}/${x}/${y}.png`);
  const esriSat = () => [`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`];
  const amapSat = () => amapSatUrls(z, gcj.x, gcj.y);
  const topoAll = () => TOPO_SUBDOMAINS.map(s => `https://${s}.tile.opentopomap.org/${z}/${x}/${y}.png`);
  const tiandituSt = () => tiandituUrls('vec_w', z, x, y);
  const tiandituSat = () => tiandituUrls('img_w', z, x, y);
  const tiandituTer = () => tiandituUrls('ter_w', z, x, y);
  const pref = currentTileSourcePref(layer);

  if (layer === 'osm') {
    const china = [...amapSt(), ...tiandituSt(), ...tencentSt(), ...osmAll()];
    const global = [...osmAll(), ...amapSt(), ...tiandituSt(), ...tencentSt()];
    return pref === 'global' ? global : china;
  }
  if (layer === 'satellite') {
    // 卫星层【不】fallback OSM：OSM 是街道图且官方政策禁止代理高流量瓦片（会返回
    // "APP IS NOT FOLLOWING THE TILE USAGE POLICY" 警告并 403）。Esri + 高德 + 天地图
    // 三卫星源已足够，全部失败直接 404（由前端 tile_fallback 切换底图），不污染卫星链。
    const china = [...amapSat(), ...tiandituSat(), ...esriSat()];
    const global = [...esriSat(), ...amapSat(), ...tiandituSat()];
    return pref === 'global' ? global : china;
  }
  if (layer === 'topo') {
    const china = [...amapSt(), ...tiandituTer(), ...tencentSt(), ...topoAll()];
    const global = [...topoAll(), ...amapSt(), ...tiandituTer(), ...tencentSt()];
    return pref === 'global' ? global : china;
  }
  return [`${TERRARIUM_TILE_URL}/${z}/${x}/${y}.png`];
}

export const TILE_LAYER_SPECS: Record<TileLayer, { maxZ: number; buildUrls: (z: number, x: number, y: number) => string[] }> = {
  osm: { maxZ: MAX_Z, buildUrls: (z, x, y) => buildUrlsWithPref('osm', z, x, y) },
  satellite: { maxZ: MAX_Z, buildUrls: (z, x, y) => buildUrlsWithPref('satellite', z, x, y) },
  topo: { maxZ: 17, buildUrls: (z, x, y) => buildUrlsWithPref('topo', z, x, y) },
  terrarium: { maxZ: 15, buildUrls: (z, x, y) => TERRARIUM_TILE_URLS.map((base) => `${base}/${z}/${x}/${y}.png`) },
};

/** 瓦片来源（供 serve 打点区分 cache=hit/miss） */
type TileSource = 'mem' | 'disk' | 'upstream';

export async function getTile(layer: TileLayer, z: number, x: number, y: number, out?: { from?: TileSource; upstream?: string }): Promise<Buffer | null> {
  const key = `v${TILE_CACHE_VERSION}:${layer}:${z}/${x}/${y}`;
  const mem = cacheGet(tileMemCache, key, TILE_TTL) as Buffer | null;
  if (mem) {
    if (out) out.from = 'mem';
    return mem;
  }
  const dp = diskTilePath(layer, z, x, y);
  const disk = readDiskTile(dp, LAYER_FORMATS[layer]);
  if (disk) {
    cacheSet(tileMemCache, key, disk, MEM_CACHE_MAX);
    if (out) out.from = 'disk';
    return disk;
  }

  const urls = TILE_LAYER_SPECS[layer].buildUrls(z, x, y);
  const buf = await fetchTileRaw(urls, LAYER_FORMATS[layer], out);
  if (!buf) return null;
  cacheSet(tileMemCache, key, buf, MEM_CACHE_MAX);
  writeDiskTile(dp, buf);
  if (out) out.from = 'upstream';
  return buf;
}

/** 瓦片坐标校验：z∈[0,22]、x/y 非负整数且 < 2^z */
function parseTileParams(zs: string, xs: string, ys: string): { z: number; x: number; y: number } | null {
  const z = Number(zs);
  const x = Number(xs);
  const y = Number(ys);
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) return null;
  if (z < 0 || z > MAX_Z) return null;
  const max = 2 ** z;
  if (x < 0 || y < 0 || x >= max || y >= max) return null;
  return { z, x, y };
}

function sendTile(res: ExpressResponse, buf: Buffer): void {
  // 卫星层可透传 JPEG：按魔数区分 Content-Type（PNG/JPEG 魔数互斥，判定安全）
  res.setHeader('Content-Type', isValidJpeg(buf) ? 'image/jpeg' : 'image/png');
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Content-Length', String(buf.length));
  res.send(buf);
}

/**
 * B3705 — **瓦片成败要能核验**（观察清单里"瓦片全 200"以前根本无法验证）。
 *
 * 由来：活动日志把 `/api/tiles` 列进 `NOISE_PATHS`（秒级频率，不该写盘），
 * 于是"今天瓦片有没有失败"只能靠翻 `prod.log` 的逐行 console —— 而那是**只在 miss 时打**的。
 * 结果就是我那句"瓦片全 200"实际上没有数据支撑（B3680 的白班观察清单第 3 项）。
 *
 * 处置：进程内计数（**不写盘**），按层 × 结果分类，`/api/health.tiles` 暴露：
 *   `{ total, byLayer: { satellite: {ok, miss404, bad400, errors}, ... }, upstreamMiss }`
 * 只读、无凭据、**不判失败**（与 configWarnings / elevationSource / tileUpstream 同口径）。
 */
interface TileCounter { ok: number; bad400: number; miss404: number; errors: number; upstreamMiss: number; cacheMissServed?: number; byUpstream: Record<string, number> }
const tileCounters = new Map<string, TileCounter>();
function tileCounterOf(layer: string): TileCounter {
  let c = tileCounters.get(layer);
  if (!c) { c = { ok: 0, bad400: 0, miss404: 0, errors: 0, upstreamMiss: 0, byUpstream: {} }; tileCounters.set(layer, c); }
  return c;
}
/** 测试隔离 */
export function resetTileCountersForTest(): void { tileCounters.clear(); }
/** 只读快照（供 `/api/health.tiles`） */
export function tileServeStats(): {
  total: number;
  byLayer: Record<string, TileCounter>;
  upstreamMiss: number;
  /** B4352：= `upstreamMiss`（新口径，意思就是“缓存 miss 且出站成功”），失败请用 miss404/errors */
  cacheMissServed: number;
} {
  const byLayer: Record<string, TileCounter> = {};
  let total = 0;
  let upstreamMiss = 0;
  for (const [layer, c] of tileCounters) {
    byLayer[layer] = { ...c, byUpstream: { ...c.byUpstream } };
    total += c.ok + c.bad400 + c.miss404 + c.errors;
    upstreamMiss += c.upstreamMiss;
  }
  return { total, byLayer, upstreamMiss, cacheMissServed: upstreamMiss };
}

function tileHandler(layer: TileLayer) {
  return async (req: Request, res: ExpressResponse) => {
    const counter = tileCounterOf(layer);
    if (!isTileProxyEnabled()) {
      counter.errors += 1;
      return res.status(503).json({ error: '瓦片代理未启用（TILE_PROXY_ENABLED=false）' });
    }
    const p = parseTileParams(req.params.z, req.params.x, req.params.y);
    if (!p) { counter.bad400 += 1; return res.status(400).json({ error: '非法瓦片坐标（z∈[0,22] 且 x/y 在范围内）' }); }
    const spec = TILE_LAYER_SPECS[layer];
    if (p.z > spec.maxZ) {
      counter.bad400 += 1;
      return res.status(400).json({ error: `该图层瓦片最大 z${spec.maxZ}（请求 z${p.z}）` });
    }
    const hit: { from?: TileSource; upstream?: string } = {};
    const buf = await getTile(layer, p.z, p.x, p.y, hit);
    if (!buf) {
      counter.miss404 += 1;
      // 上游失败留痕（发布排查关键：区分代理开关/坐标非法/上游故障）
      console.warn(`[TileProxy] serve ${layer} ${p.z}/${p.x}/${p.y} -> 404 (upstream fail)`);
      return res.status(404).json({ error: '瓦片上游获取失败' });
    }
    // 命中打点：仅上游出站成功（miss）时打点，验证代理真实出站链路；缓存命中为稳态不刷屏
    counter.ok += 1;
    if (hit.from === 'upstream') {
      /**
       * B4352 —— **这个名字害人**：`upstreamMiss` 统计的是"**缓存 miss 且上游出站成功(200)**"，
       * 是"出站取图次数"，**不是**上游失败。patrol 曾把它读成"上游未命中 41%"并 WARN
       * （现场 27 次里 11 次 = 缓存命中率 59%，完全健康）。
       * 现在两字段并存：`cacheMissServed`（新口径，语义自解释）+ `upstreamMiss`（旧字段，兼容不要删）。
       * 真正的失败看 `miss404`（上游全败）与 `errors`。
       */
      counter.upstreamMiss += 1;
      counter.cacheMissServed = (counter.cacheMissServed ?? 0) + 1;
      if (hit.upstream) counter.byUpstream[hit.upstream] = (counter.byUpstream[hit.upstream] ?? 0) + 1;
      // B5063：逐块成功行默认不打（一天 4.5 万行，计数已在 /api/health.tiles）；`TILE_PROXY_DEBUG=1` 时保留
      if (shouldLogTileUpstreamMiss()) {
        console.log(`[TileProxy] serve ${layer} ${p.z}/${p.x}/${p.y} -> 200 (upstream miss${hit.upstream ? ` via ${hit.upstream}` : ''})`);
      }
    }
    return sendTile(res, buf);
  };
}

tileProxyRouter.get('/api/tiles/osm/:z/:x/:y.png', tileHandler('osm'));
/**
 * B4336 —— **影像 datum 与配准偏移由服务端给出**（唯一知道"这块瓦片来自哪个源"的一方）。
 *
 * 用户反馈：「水系在卫星图上贴合很不好、错位严重」。实测该地块 GCJ-02 偏移
 * `东 +467m / 北 -151m（合计 491m）`（天安门 556m、西湖 522m）—— 正是"错位严重"的量级。
 * 服务端对高德/腾讯瓦片做的是**索引换算到 GCJ 网格**（B3772），而几何（DEM/OSM/龙脉）是 WGS84；
 * 要让两者对齐，前端必须把影像**平移 +offset**（`satellite_layout.offsetMeters`，正东/正北为正）。
 *
 * 前端无法自行判断"当前源是不是 GCJ"（策略在 config，且会随后台切换），所以由这里回答：
 * 卫星层首个上游决定 datum；`dx/dy` 用与瓦片换算**同一套算法**（`gcjOffsetMeters`）。
 */
tileProxyRouter.get('/api/tiles/datum', (req: Request, res: ExpressResponse) => {
  const lng = Number(req.query.lng);
  const lat = Number(req.query.lat);
  if (!Number.isFinite(lng) || !Number.isFinite(lat) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return res.status(400).json({ error: '缺少合法 lng/lat' });
  }
  const pref = currentTileSourcePref('satellite');
  // 与 buildUrlsWithPref 的 satellite 链顺序一致：china ⇒ 高德优先（GCJ）；global ⇒ Esri 优先（WGS84）
  const datum: 'gcj' | 'wgs84' = pref === 'global' ? 'wgs84' : 'gcj';
  const off = datum === 'gcj' ? gcjOffsetMeters(lng, lat) : { dEast: 0, dNorth: 0, total: 0 };
  return res.json({
    datum,
    pref,
    dx: Math.round(off.dEast),
    dy: Math.round(off.dNorth),
    total: Math.round(off.total),
    note: datum === 'gcj'
      ? '卫星瓦片来自 GCJ-02 源（高德/腾讯）：影像需按 dx/dy 平移才能与 WGS84 几何对齐'
      : '卫星瓦片来自 WGS84 源（Esri/天地图）：无需平移',

  });
});

tileProxyRouter.get('/api/tiles/satellite/:z/:x/:y.png', tileHandler('satellite'));
tileProxyRouter.get('/api/tiles/topo/:z/:x/:y.png', tileHandler('topo'));
tileProxyRouter.get('/api/tiles/terrarium/:z/:x/:y.png', tileHandler('terrarium'));

// ═══════════════════════════════════════
// 地理编码代理（高德 → nominatim fallback；key 服务端读取）
// ═══════════════════════════════════════


/**
 * B3645：key 文件候选路径集中一处（`GEO_KEYS_FILE` 可覆盖——测试隔离/私有部署都能用）。
 * 同时供 `/api/health` 判定"地理编码会不会降级"（缺 key = 地名恒 404，属可动作的配置问题）。
 */
/**
 * B4024e — **高德 key 的候选路径单一真源**（原实现在本文件，缺 `server/data/geo_keys.json`）。
 *
 * 红线6 把 key 私有化到 `server/data/geo_keys.json`（不进 `public/`、不进 bundle）后，
 * 本文件的候选列表**没有跟着改** ⇒ `amapKeysConfigured()` 恒 false ⇒ `/api/health.configWarnings`
 * 一直报 `geo_keys_missing`，而**实际是有 key 的**（实测：`server/data/geo_keys.json` 有 1 个 key，
 * 反向地理编码走的是 amap 成功路径）。
 *
 * 现在候选顺序与 `geo_proxy.ts` 的 `loadAmapKeysFromDisk()` 完全一致（**同一份列表**）：
 * ① `GEO_KEYS_FILE` 环境变量 —— **显式指定即独占**（设了就只读它，不再回退；测试隔离与私有部署都靠这条）
 * ② `server/data/geo_keys.json`（红线6 的正式位置）
 * ③ `public/geo_keys.json`（历史回退）
 * ④ `dist/geo_keys.json`（历史回退）
 */
export function geoKeysCandidates(): string[] {
  const envFile = (process.env.GEO_KEYS_FILE || '').trim();
  if (envFile) return [envFile]; // 显式独占（B3645 的测试隔离语义）
  return [
    path.join(process.cwd(), 'server', 'data', 'geo_keys.json'),
    path.join(process.cwd(), 'public', 'geo_keys.json'),
    path.join(process.cwd(), 'dist', 'geo_keys.json'),
  ];
}

/** 高德 key 是否已配置（同步读，供 /api/health 的 configWarnings 用） */
export function amapKeysConfigured(): boolean {
  for (const p of geoKeysCandidates()) {
    try {
      if (!fs.existsSync(p)) continue;
      const json = JSON.parse(fs.readFileSync(p, 'utf8')) as { amap?: unknown };
      const keys = Array.isArray(json.amap)
        ? json.amap.filter((k: unknown): k is string => typeof k === 'string' && k.length > 0)
        : [];
      return keys.length > 0;
    } catch { /* 下一个候选 */ }
  }
  return false;
}

// ═══════════════════════════════════════
// 高程逐点代理（Open-Meteo Elevation API 转发；客户端零直连）
// ═══════════════════════════════════════

/** Open-Meteo 单次最大点数（上游硬限制 100，超出返回 400） */
const OPEN_METEO_MAX_POINTS = 100;
/**
 * B3638 — 高程主源的两个实测问题（都不改语义，只改"等多久/重复等几次"）：
 *   ① 主源超时一直借用正向地理编码的 `GEOCODE_TIMEOUT`（8s）。实测（2026-10-24 当天 299 次请求）
 *      open-meteo 正常 0.8–2.7s、p90 3.2s；**10–26s 的那些全是"8s 超时 + terrarium 兜底"叠加**。
 *      → 主源独立预算 `ELEVATION_PRIMARY_TIMEOUT_MS`（默认 4000）。
 *   ② 分析过程中客户端会**并发发出同一批点**（同一次分析的多个面板/复算），
 *      上游被限流 → 每个副本各自 8s 超时 → 兜底风暴。
 *      → 相同点集**单飞**（in-flight 合并）：同一批点只出一趟站。
 */
const ELEVATION_PRIMARY_TIMEOUT_MS = Number(process.env.ELEVATION_PRIMARY_TIMEOUT_MS ?? 4000);
const elevationInflight = new Map<string, Promise<{ ok: true; elevation: number[]; extra: Record<string, unknown> } | { ok: false; note: string }>>();

export function resetElevationInflightForTest(): void { elevationInflight.clear(); }
/** B4389：测试出口 —— 直接操作高程缓存（模拟"用户之前访问过附近点位"） */
export function elevationCacheForTest(): typeof elevationCache { return elevationCache; }
export function elevationInflightSizeForTest(): number { return elevationInflight.size; }

/** 单飞键：点集按 5 位小数（≈1m，与高程缓存同口径）排序后摘要，顺序无关 */
export function elevationFlightKey(lats: number[], lngs: number[]): string {
  const pts = lats.map((la, i) => `${la.toFixed(5)},${(lngs[i] ?? 0).toFixed(5)}`).sort();
  return `${pts.length}|${pts.join(';')}`;
}

/** 上游失败负缓存（日志驱动 B417：2026-06-18～09-09 累计 4799 次 502，客户端批量重试风暴时逐请求都会再等 8s 超时；
 *  短负缓存内直接快败并附上次失败原因与建议重试时间，吸收重试风暴） */
import { elevationCache, splitByCache, mergeAndStore } from '../elevation_cache.ts';

let elevationUpstreamFailUntil = 0;
let elevationUpstreamFailNote = '';
/**
 * B3620：兜底（terrarium）为什么失败。
 *
 * 由来：`1022` 真实用户 `POST /api/dem/elevation` **502×10** —— 三条失败路径都已尽力尝试 terrarium，
 * 所以 502 意味着"两个源都挂了"；但原来 `terrariumElevations` 只返回 `null`，
 * **原因被 `.catch(() => null)` 吞掉**，事后无法判断是"缺瓦片 / 上游 403 / 解码失败"。
 * 现在把最后一条原因留在状态里，并回传给客户端（同一冷却窗口径不变）。
 */
let elevationFallbackFailNote = '';
/** B4380：serve-stale 计数（降级必须可见：`/api/health.elevationSource.staleServed`） */
let elevationStaleServed = 0;/** B4389：最近邻近似服务的次数（health 自报） */let elevationApproxServed = 0;

/** 兜底失败响应体（纯函数，便于单测）：必须带「为什么兜底也没成」 */
export function buildElevationFailureBody(note: string, fallbackError: string, retryAfterMs: number): Record<string, unknown> {
  const body: Record<string, unknown> = { error: note, retryAfterMs };
  if (fallbackError) body.fallbackError = fallbackError;
  return body;
}

// ═══ B1368：terrarium 兑底瓦片跨请求正缓存 + 兑底失败延长负缓存 ═══
// 由来：0921 生产日志 POST /api/dem/elevation 502×20，单请求耗时 24-66s——Open-Meteo 8s abort 后
// terrarium 三镜像×8s 串行兑底（最坏 24s），且兑底失败不延长负缓存 ⇒ 30s 冷却过期后新请求
// 再烧 30s+，07:34-07:37 每 30-60s 循环阻塞 Express 连接。修复三件套：
//   ① 兑底瓦片跨请求正缓存（TTL 30min，上限 64 张 ×128KB=8MB）——同区域重复请求零出站；
//   ② 单镜像超时 8s→5s（三镜像最坏 15s，0921 实录 24-66s 明显超预算）；
//   ③ 兑底失败延长负缓存（剩余+30s，上限 5min）并登记『兑底亦失败』——避免冷却期后循环烧。
const TERRARIUM_ELEV_TILE_CACHE_TTL_MS = 30 * 60 * 1000;
const TERRARIUM_ELEV_TILE_CACHE_MAX = 64;
const TERRARIUM_ELEV_FALLBACK_MAX_COOLDOWN_MS = 5 * 60 * 1000;
const terrariumElevTileCache = new Map<string, { t: number; data: TerrariumElevTile }>();
/**
 * B4171 — **瓦片级缺片负缓存**（日志驱动）。
 *
 * 由来（2026-11-09 11:20–11:30 实测）：真实用户（Chrome UA，非探针）在秦岭一带
 * **连续换 8 个 bbox**，`POST /api/dem/elevation` 出现 **502×10，每条都是 12.0–12.1s**；
 * 该窗口真实请求 **44 条里 11 条 502（25%）**。
 *
 * 为什么现有机制没救到：`terrariumFailUntil` 是**全局**冷却，而"缺瓦片"这条路径
 * （瓦片确实不存在，不是网络故障）**不计入**它（B4156 登记过，当时的顾虑是"误伤临时抖动"）。
 * 结果：同一张缺片瓦片被 8 次请求各重走一遍「3 镜像 × 5s」。
 *
 * 与 B4156 顾虑的区别：这是**瓦片级**（key = `z/x/y`），不是全局——
 * 其它瓦片照常请求，不会因为一张缺片而整体降级；TTL 也短（60s），抖动恢复后很快自动放行。
 */
/**
 * **必须函数读取**（B4171 自身踩的坑）：写成模块级 `const TTL = Number(process.env.X)` 时，
 * 值在**模块加载那一刻**就固定了 ⇒ 测试里改 env 不生效（锁3 首版因此假红：
 * "到期后应重新尝试" 实测 `calls` 不增）。与 B1368 的 `terrariumFailCooldownMs()` 同处理。
 */
const terrariumElevTileNegTtlMs = (): number => {
  const v = Number(process.env.TERRARIUM_ELEV_TILE_NEG_TTL_MS ?? 60000);
  return Number.isFinite(v) && v >= 0 ? v : 60000;
};
const terrariumElevTileNegCache = new Map<string, number>();
/** 清空瓦片负缓存（测试/运维用） */
export function clearTerrariumElevTileNegCacheForTest(): void {
  terrariumElevTileNegCache.clear();
}
/** 负缓存当前条数（测试/健康检查用） */
export function terrariumElevTileNegCacheSizeForTest(): number {
  return terrariumElevTileNegCache.size;
}

/** 兑底失败延长负缓存（B1368）；导出供测试 */
export function extendElevationFailCooldownForTest(now: number = Date.now()): void {
  const remaining = Math.max(0, elevationUpstreamFailUntil - now);
  const extended = now + Math.min(remaining + 30_000, TERRARIUM_ELEV_FALLBACK_MAX_COOLDOWN_MS);
  // B3669：**当日额度耗尽**的冷却不能被"兜底也失败"的 5min 上限压回去
  elevationUpstreamFailUntil = Math.max(extended, elevationDailyExhaustedUntil);
  /**
   * B4154 — **不许无限嵌套**。
   * 实测（`patrol:health`）：这条 note 被连续调用后变成
   * `兜底亦失败（兜底亦失败（…（上游 Open-Meteo HTTP 429）…））` —— **12 层括号**，
   * 运维在 `/api/health` 里看到的是这串噪声而不是"429 额度耗尽"。
   *
   * 处置：若已带前缀，**不再套一层**（保留首次记录的最内层原因）。
   */
  if (!elevationUpstreamFailNote.startsWith('兜底亦失败（')) {
    elevationUpstreamFailNote = `兜底亦失败（${elevationUpstreamFailNote}）`;   // B3699：错别字（兑→兜），这条会进 /api/health 给运维看
  }
}

/** 测试读取：兑底瓦片正缓存条数 */
export function terrariumElevTileCacheSizeForTest(): number {
  return terrariumElevTileCache.size;
}

/** 测试注入：清空兑底瓦片正缓存 */
export function resetTerrariumElevTileCacheForTest(): void {
  terrariumElevTileCache.clear();
}

/** 测试注入：重置负缓存状态 */
/** B3668：测试钩子——直接设定冷却截止与"上次主源尝试时间"（验证半开探测） */
export function setElevationFailStateForTest(until: number, lastAttemptAt = 0, dailyExhaustedUntil = 0): void {
  elevationUpstreamFailUntil = until;
  elevationLastPrimaryAttemptAt = lastAttemptAt;
  elevationDailyExhaustedUntil = dailyExhaustedUntil;
}

export function resetElevationFailStateForTest(): void {
  elevationUpstreamFailUntil = 0;
  elevationDailyExhaustedUntil = 0;
  elevationUpstreamFailNote = '';
}

/** 测试读取：负缓存剩余毫秒与备注 */
/**
 * B3673 — 供 `/api/health` 用的**高程源状态摘要**（不含凭据、不做网络请求）。
 *
 * 由来（2026-10-25）：open-meteo 免费额度按天耗尽后，系统自动走 terrarium 兜底，
 * 功能完全正常——但**没人知道现在走的是兜底**：`/api/health` 200、`verify:prod` 6/6、
 * 页面也正常。这类"降级但健康"的状态必须能被一眼看到，否则"今天额度用完了"只能靠翻日志。
 */
/**
 * B4349 —— **高程失败原因留档**（环形缓冲，最近 5 次）。
 *
 * 由来：2026-11-12 有 **156 次 502**（占当日 9.8%，每次 ~12.1s），但事后只能看到"502 了 156 次"——
 * 503/502 的响应体里虽有 `fallbackError`，但**日志不存响应体**，健康面也只有一个"当前是否降级"的快照。
 * 上游一恢复（`degraded:false`）就查不出"刚才为什么全挂"。
 */
const elevationFailureRing: Array<{ at: string; primary: string; fallback: string }> = [];

export function recordElevationFailure(primaryNote: string, fallbackNote: string): void {
  elevationFailureRing.push({
    at: new Date().toISOString(),
    primary: String(primaryNote || '').slice(0, 120),
    fallback: String(fallbackNote || '').slice(0, 160),
  });
  while (elevationFailureRing.length > 5) elevationFailureRing.shift();
}

export function resetElevationFailureRingForTest(): void {
  elevationFailureRing.length = 0;
}

export function elevationSourceStatus(): {
  primary: 'open-meteo';
  degraded: boolean;
  degradedReason: string | null;
  resumeInSec: number;
  fallback: 'terrarium';
  fallbackCoolingSec: number;
  fallbackCoolingReason: string | null;
  staleServed: number;
  approxServed: number;
  nearestMaxMeters: number;
  recentFailures: Array<{ at: string; primary: string; fallback: string }>;
} {
  const remainingMs = Math.max(0, elevationUpstreamFailUntil - Date.now());
  return {
    primary: 'open-meteo',
    degraded: remainingMs > 0,
    degradedReason: remainingMs > 0 ? (elevationUpstreamFailNote || '上游不可用') : null,
    resumeInSec: Math.round(remainingMs / 1000),
    fallback: 'terrarium',
    // B4349：兜底通道自身是否在冷却（"两个源都挂了"与"只是兜底慢"要能分开看）
    fallbackCoolingSec: Math.max(0, Math.round((terrariumFailUntil - Date.now()) / 1000)),
    staleServed: elevationStaleServed,   // B4380：两源皆败时改用过期缓存的次数
    approxServed: elevationApproxServed,  // B4389：两源皆败时用最近邻旧值近似的次数
    nearestMaxMeters: elevationNearestMaxMeters(),
    fallbackCoolingReason: terrariumFailUntil > Date.now() ? (terrariumFailNote || '兜底通道冷却中') : null,
    recentFailures: [...elevationFailureRing],
  };
}

export function elevationFailStateForTest(): { remainingMs: number; note: string; fallbackNote: string } {
  return {
    remainingMs: Math.max(0, elevationUpstreamFailUntil - Date.now()),
    note: elevationUpstreamFailNote,
    // B3620：兜底为什么失败（缺瓦片/解码失败…），让 502 不再"只有上游原因"
    fallbackNote: elevationFallbackFailNote,
  };
}

// ═══ B1190：elevation terrarium 跨源兑底 ═══
// 由来：0917/0919 生产日志 POST /api/dem/elevation 502×26（Open-Meteo 上游失败 + 负缓存
// 冷却内客户端批量重试风暴逐请求快败）⇒ 阴宅 3D/水文退回合成地形。兑底：Mapzen terrarium
// PNG 高程（TERRARIUM_TILE_URLS 三镜像，B1000 实测 200；逐点双线性取值 ≤100 点，z13 ≈19m/px）。
// 诚实化：响应 source:'terrarium' 明示数据源（垂直基准与 Open-Meteo Copernicus 源略差，数米级）；
// 兑底成功不清负缓存（Open-Meteo 上游仍冷却，语义不变）。
const TERRARIUM_ELEV_Z = 13;
const TERRARIUM_ELEV_TIMEOUT_MS = 5000; // B1368：8s→5s（三镜像最坏 15s；0921 实录单请求 24-66s 超预算）

interface TerrariumElevTile { w: number; h: number; data: Int16Array }

let terrariumElevLoaderOverride: ((url: string) => Promise<TerrariumElevTile | null>) | null = null;
/** 测试注入：terrarium 高程瓦片加载器（null 恢复生产直连 + pngjs 解码） */
export function setTerrariumLoaderForTest(loader: ((url: string) => Promise<TerrariumElevTile | null>) | null): void {
  terrariumElevLoaderOverride = loader;
}

/**
 * B3564（日志驱动）：terrarium 兜底也需要**失败冷却**。
 *
 * 由来：10-22 15:30–15:43 的 13 分钟里真实用户 DEM 请求全部 502，而同一窗口其它端点
 * 31–38 次 200（→ 不是整机断网，是 DEM 出站通道不可用）。逐条耗时：
 *   `POST /api/dem/elevation` **15–27s** 才 502、`copernicus` 58–93s。
 * 原因：Open-Meteo 8s 超时后进入 terrarium 兜底，而兜底**没有失败记忆**——
 * 每个请求都要把「瓦片数 × 3 镜像 × 5s」重走一遍，等于把故障代价按请求数放大。
 * 修复：三镜像全败即把 terrarium 标记不可用 `TERRARIUM_FAIL_COOLDOWN_MS`（默认 60s），
 * 冷却期内兜底**立即返回 null**（零出站），502 响应带 `retryAfterMs`。
 */
let terrariumFailUntil = 0;
let terrariumFailNote = '';
/** B4349：**兜底通道冷却也要能重置** —— 首版没有这个钩子，测试用例之间会互相污染
 *（① 设的 60s 冷却被 ② 读到，反证直接假红）。与 B4171「reset 必须清全部相关状态」同族。 */
export function resetTerrariumFailStateForTest(): void {
  terrariumFailUntil = 0;
  terrariumFailNote = '';
}

function terrariumFailCooldownMs(): number {
  const n = Number(process.env.TERRARIUM_FAIL_COOLDOWN_MS ?? 60_000);
  return Number.isFinite(n) && n >= 0 ? n : 60_000;
}
/** 502 重试建议：terrarium 冷却剩余优先，否则沿用上游 30s 语义 */
function retryAfterMsFromCooldown(): number {
  const left = terrariumFailUntil - Date.now();
  return left > 0 ? left : 30_000;
}
/** 测试用：读取/重置 terrarium 冷却状态 */
export function terrariumFailStateForTest(): { until: number; note: string } {
  return { until: terrariumFailUntil, note: terrariumFailNote };
}
export function resetTerrariumFailForTest(): void {
  terrariumFailUntil = 0;
  terrariumFailNote = '';
  /**
   * B4171：reset 必须把**瓦片级负缓存一起清**。
   * 首版漏了 ⇒ `b3564` 锁2/锁3 变红（前一个 it 留下的缺片记忆把后一个 it 的"恢复探测"拦住），
   * 而且现象很像"我的清逻辑没生效"（实际是跨用例污染）。**reset 要 reset 全部相关状态**。
   */
  terrariumElevTileNegCache.clear();
}

/** 经纬度 → Web Mercator 瓦片序号（导出供 B1190 投影锚点锁） */
export function terrariumTileXY(lat: number, lng: number, z: number): [number, number] {
  const n = Math.pow(2, z);
  const x = Math.floor(((lng + 180) / 360) * n);
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const latRad = (clamped * Math.PI) / 180;
  const y = Math.floor(((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n);
  return [x, Math.max(0, Math.min(n - 1, y))];
}

/** terrarium PNG 解码：elev = R*256 + G + B/256 - 32768（Mapzen terrarium 编码规范） */
async function decodeTerrariumPng(buf: ArrayBuffer): Promise<TerrariumElevTile | null> {
  try {
    const { PNG } = await import('pngjs');
    const png = PNG.sync.read(Buffer.from(buf));
    if (!png.width || !png.height) return null;
    const data = new Int16Array(png.width * png.height);
    for (let i = 0; i < data.length; i++) {
      const r = png.data[i * 4];
      const g = png.data[i * 4 + 1];
      const b = png.data[i * 4 + 2];
      data[i] = r * 256 + g + b / 256 - 32768;
    }
    return { w: png.width, h: png.height, data };
  } catch {
    return null;
  }
}

/** 三镜像轮询加载单瓦片（5s 超时；B1368：跨请求正缓存命中零出站；不重试——三镜像即三层余度） */
async function loadTerrariumElevTile(z: number, x: number, y: number): Promise<TerrariumElevTile | null> {
  // B3564：冷却期内不再出发（故障窗口里每个请求重走"瓦片×镜像×5s"只会放大代价）
  if (Date.now() < terrariumFailUntil) return null;
  /**
   * B4171 — **全局冷却到期 ⇒ 一并清瓦片负缓存**（给恢复探测一次机会）。
   *
   * B3564 的语义是"冷却到期后恢复尝试"；瓦片级负缓存（60s）会率先把它架空：
   * 所有瓦片都在负缓存里 ⇒ 没有任何瓦片去尝试 ⇒ 全局冷却**永远解除不了**
   * （B3564 锁2/锁3 因此变红，是真回归）。
   * 现在：两者是"层级"关系 —— 全局冷却判断上游整体，瓦片负缓存判断单张瓦片；
   * **上游整体判定恢复时，瓦片级记忆一起作废**。
   */
  if (terrariumFailUntil > 0 && Date.now() >= terrariumFailUntil) {
    terrariumFailUntil = 0;
    terrariumFailNote = '';
    terrariumElevTileNegCache.clear();
  }
  // B1368 ①：正缓存命中（TTL 内）直接返回，不做出站
  const ck = `${z}/${x}/${y}`;
  // B4171：这张瓦片最近确定取不到 ⇒ 直接 null，不再烧「3 镜像 × 5s」
  const negAt = terrariumElevTileNegCache.get(ck);
  if (negAt != null) {
    if (Date.now() - negAt < terrariumElevTileNegTtlMs()) return null;
    terrariumElevTileNegCache.delete(ck);
  }
  const hit = terrariumElevTileCache.get(ck);
  if (hit && Date.now() - hit.t < TERRARIUM_ELEV_TILE_CACHE_TTL_MS) return hit.data;
  if (hit) terrariumElevTileCache.delete(ck);
  /**
   * B4391 —— **三镜像并行取首成功**（原来是串行）。
   *
   * 实测（本机，同一张冷瓦片）：单镜像直连 S3 **2.0–2.9s**，而经代理 **3.0s / 8.3s / 9.0s / 13.9s**。
   * 差额全部来自"串行重试"：`TERRARIUM_ELEV_TIMEOUT_MS` 5s × 3 镜像 = 最坏 15s，
   * 而 `ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS` 只有 12s ⇒ **一张慢瓦片就能把整批高程拖成 502**
   * （health.recentFailures 里 `terrarium 兜底预算耗尽（12000ms）缺瓦片 1/1` 就是这么来的）。
   *
   * 这三个 URL 是**同一个桶的不同入口**，失败/慢高度相关 ⇒ 串行只是把同一段网络时间叠三次。
   * 并行后最坏 = max(单镜像) ≈ 3–5s；全败时的额外出站由瓦片负缓存 + 通道冷却兜住（B4171）。
   */
  const attemptMirror = async (base: string) => {
    const url = `${base}/${z}/${x}/${y}.png`;
    try {
      if (terrariumElevLoaderOverride) {
        const t = await terrariumElevLoaderOverride(url);
        return t ?? null;
      }
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), TERRARIUM_ELEV_TIMEOUT_MS);
      let buf: ArrayBuffer;
      try {
        const resp = await outbound(url, { signal: ctrl.signal });
        if (!resp.ok) return null;
        buf = await resp.arrayBuffer();
      } finally {
        clearTimeout(timer);
      }
      return await decodeTerrariumPng(buf);
    } catch {
      return null;
    }
  };
  {
    // **首成功即返回**（`Promise.allSettled` 会等最慢的那个 —— 那还是 5s，等于没并行）
    /**
     * 注入的 loader 只有**一份**（测试用它统计出站次数/并发）⇒ 不许被"三镜像"乘 3。
     * 生产（无注入）才做真并行。
     */
    const mirrors = terrariumElevLoaderOverride ? TERRARIUM_TILE_URLS.slice(0, 1) : TERRARIUM_TILE_URLS;
    const decoded = await new Promise<TerrariumElevTile | null>((resolve) => {
      let pending = mirrors.length;
      let done = false;
      for (const base of mirrors) {
        attemptMirror(base)
          .then((r) => { if (!done && r) { done = true; resolve(r); } })
          .catch(() => { /* 单镜像异常：等其它 */ })
          .finally(() => {
            pending -= 1;
            if (pending === 0 && !done) { done = true; resolve(null); }
          });
      }
    });
    if (decoded) {
      // 成功落正缓存（容量淘汰最旧）
      if (terrariumElevTileCache.size >= TERRARIUM_ELEV_TILE_CACHE_MAX) {
        let oldestKey: string | null = null;
        let oldestT = Infinity;
        for (const [k, v] of terrariumElevTileCache) {
          if (v.t < oldestT) { oldestT = v.t; oldestKey = k; }
        }
        if (oldestKey) terrariumElevTileCache.delete(oldestKey);
      }
      terrariumElevTileCache.set(ck, { t: Date.now(), data: decoded });
      terrariumElevTileNegCache.delete(ck); // B4171：取到了 ⇒ 清负缓存
      terrariumFailUntil = 0;      // 成功即解除冷却
      terrariumFailNote = '';
      return decoded;
    }
  }
  // B4171：**这张**瓦片三镜像全败 ⇒ 记负缓存（60s 内同瓦片直接 null）
  terrariumElevTileNegCache.set(ck, Date.now());
  if (terrariumElevTileNegCache.size > 512) {
    // 容量上限（约 8 个 0.6° 地块的瓦片量）—— 超了删最旧
    let oldestKey: string | null = null;
    let oldestT = Infinity;
    for (const [k, t] of terrariumElevTileNegCache) { if (t < oldestT) { oldestT = t; oldestKey = k; } }
    if (oldestKey) terrariumElevTileNegCache.delete(oldestKey);
  }
  // B3564：三镜像全败 → 进入冷却（下一个兜底请求直接 null，不再逐瓦片烧 15s）
  const cd = terrariumFailCooldownMs();
  if (cd > 0) {
    terrariumFailUntil = Date.now() + cd;
    terrariumFailNote = `terrarium 三镜像全败（冷却 ${Math.round(cd / 1000)}s）`;
  }
  return null;
}

/** B1190 主入口：逐点 terrarium 取高程（瓦片级缓存；任一点无数据即 null 穿透 502） */
/** B3382：terrarium 兜底瓦片并发加载（原实现逐点 await 串行——冷缓存下 N 个瓦片
 *  × 3 镜像 × 5s 超时 = 请求 30s+，阴宅冷启动 502 即由此而来）。
 *  先按键去重、再有界并发拉取（上限 4），最后逐点取值——输出顺序与串行版完全一致。 */
const TERRARIUM_TILE_CONCURRENCY = 4;
/**
 * B3665 — **兜底也要有总预算**。
 *
 * 实测（2026-10-25，open-meteo 被我的探针打到 **429**）：`POST /api/dem/elevation` 出现
 * **20,991ms / 13,972ms / 10,232ms** 的长尾——路径是「主源 4s 超时 → terrarium 兜底」，
 * 而兜底原本是「瓦片数 × 3 镜像 × 5s」**没有总预算**（20 块瓦片理论最坏 75s）。
 * 现在：兜底整体预算 `ELEVATION_FALLBACK_BUDGET_MS`（默认 6000）；超预算的瓦片不再尝试，
 * 缺失点按"没取到"处理（**不编造高程**），并在 `fallbackError` 里如实写"预算耗尽"。
 * 另：429 属"被限流"，冷却期从 30s 抬到 `ELEVATION_429_COOLDOWN_MS`（默认 60000）——
 * 30s 太短，冷却一过就再撞一次，形成"每 30s 烧 20s"的循环。
 */
const ELEVATION_FALLBACK_BUDGET_MS = Number(process.env.ELEVATION_FALLBACK_BUDGET_MS ?? 6000);
/** B4389：最近邻旧值的最大偏移（米）。300m ≈ 高程缓变尺度；更大就不可当"近似"了 */
function elevationNearestMaxMeters(): number {
  const n = Number(process.env.ELEVATION_NEAREST_MAX_M ?? 300);
  return Number.isFinite(n) && n > 0 ? n : 300;
}
/**
 * B3699 — **上游已知不可用时，兜底预算要放宽**。
 *
 * 由来（今天实机）：探针一轮里出现 2 次 `POST /api/dem/elevation` **502（6,008 / 6,498ms）**，
 * 当时 `/api/health.elevationSource` = `degraded:true`、原因「兑底亦失败（上游 Open-Meteo HTTP 429）」。
 * 即：主源被限流 → 只能靠 terrarium → 而 terrarium 给的是**同一条 6s 预算** → 冷瓦片一慢就 502。
 * 但此时**没有第二条路**：既然已经确定主源不可用，多等几秒换来成功，比 6s 准点失败更好。
 *
 * 处置：`elevationFallbackBudgetMs(primaryDown)` —— 主源正常时仍用 6s（不为兜底多等），
 * 主源已知不可用（冷却中 / 刚 429 / 5xx）时用 `ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS`（默认 12000）。
 */
const ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS = Number(process.env.ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS ?? 12_000);

/** 兜底预算选择（纯函数，便于单测）：主源不可用时给更宽的预算 */
export function elevationFallbackBudgetMs(primaryDown: boolean): number {
  /**
   * B4349：**必须函数读取**（B4174 同族坑）——写成模块级 `const X = Number(process.env.X)` 时，
   * 值在**模块加载那一刻**冻结 ⇒ 测试改 env 测不到（本批首版就因此把 1.2s 预算测成 12.1s）。
   */
  const base = Math.max(1000, envMs('ELEVATION_FALLBACK_BUDGET_MS', 6000));
  if (!primaryDown) return base;
  const wide = Math.max(1000, envMs('ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS', 12_000));
  return Math.max(base, wide);
}

/** 读 env 毫秒（每次调用现读；非法值回落默认） */
function envMs(name: string, dflt: number): number {
  const n = Number(process.env[name] ?? dflt);
  return Number.isFinite(n) ? n : dflt;
}
const ELEVATION_429_COOLDOWN_MS = Number(process.env.ELEVATION_429_COOLDOWN_MS ?? 60_000);
/**
 * B3668 — **半开探测**：冷却期内不是一直等，而是每隔 `ELEVATION_HALFOPEN_PROBE_MS`（默认 15s）
 * 允许**一次**主源探测；成功即解除冷却（立刻回到快路径），失败则继续冷却。
 *
 * 由来（实测）：429 之后上游 1.6s 就恢复了，但我们的 60s 冷却还在，于是整分钟都在走 terrarium
 * （2.5s、且依赖第三方）。电路断路器本来就该"半开试一下"，而不是死等固定时间。
 */
const ELEVATION_HALFOPEN_PROBE_MS = Number(process.env.ELEVATION_HALFOPEN_PROBE_MS ?? 15_000);
let elevationLastPrimaryAttemptAt = 0;
/**
 * B3669 — **区分"限流"与"当日额度耗尽"**。
 *
 * 实测（2026-10-25）：open-meteo 返回 `429 {"reason":"Daily API request limit exceeded. Please try again tomorrow."}`
 * —— 这不是"过一会儿就好"的限流，而是**当日额度用完**（免费额度按天）。
 * 原来的处理把它当普通 429（60s 冷却 + 每 15s 半开探测），结果整天每隔一分钟就去撞一次。
 * 现在：识别到 daily 语义 → 冷却 `ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS`（默认 6h），
 * 期间**不做半开探测**；note 里如实写"当日额度耗尽"。
 */
const ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS = Number(process.env.ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS ?? 6 * 60 * 60 * 1000);
/**
 * B3683 — **"当日额度耗尽"的冷却应该对着额度重置时刻**，而不是拍一个 6h。
 *
 * 实测（2026-10-25 07:04 本地 / **23:04 UTC**）：open-meteo 仍回 `429 Daily API request limit exceeded`，
 * 而额度在 **UTC 00:00** 重置（约 56 分钟后）。
 * 若在 21:15 UTC 撞到额度耗尽并按 6h 冷却，会一直守到 **03:15 UTC**——比真正重置晚 3 小时+
 * （期间明明上游已恢复，我们还在用兜底）。
 *
 * 现在：默认冷却到「下一个 UTC `ELEVATION_DAILY_RESET_UTC_HOUR`（默认 0）点 + 2 分钟缓冲」，
 * 上限 12h；显式设置 `ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS>0` 时仍按固定时长（便于压测/特殊环境）。
 */
const ELEVATION_DAILY_RESET_UTC_HOUR = Number(process.env.ELEVATION_DAILY_RESET_UTC_HOUR ?? 0);

/** 下一次额度重置时刻（UTC 小时点 + 2 分钟缓冲）——纯函数，便于单测 */
export function nextDailyResetAt(nowMs: number, utcHour = ELEVATION_DAILY_RESET_UTC_HOUR, bufferMs = 120_000): number {
  const now = new Date(nowMs);
  const base = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), Math.max(0, Math.min(23, Math.floor(utcHour))), 0, 0, 0);
  let next = base + bufferMs;
  if (next <= nowMs) next += 24 * 60 * 60 * 1000;
  return next;
}

/** 当日额度耗尽时的冷却截止时刻：默认对着 UTC 重置点，上限 12h；显式配置则用固定时长 */
export function dailyExhaustedUntil(nowMs: number): number {
  if (Number.isFinite(ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS) && process.env.ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS) {
    return nowMs + Math.max(60_000, ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS);
  }
  return Math.min(nextDailyResetAt(nowMs), nowMs + 12 * 60 * 60 * 1000);
}
let elevationDailyExhaustedUntil = 0;

async function terrariumElevations(
  lats: number[], lngs: number[], budgetMs: number = ELEVATION_FALLBACK_BUDGET_MS, // B3699：预算由调用方按"主源是否已知不可用"选择
): Promise<number[] | null> {
  const deadline = Date.now() + Math.max(1000, budgetMs); // B3665：兜底总预算
  const tiles = new Map<string, TerrariumElevTile | null>();
  // 1) 逐点算键，按首次出现顺序去重
  const seen = new Set<string>();
  const order: Array<[number, number]> = [];
  const xys: Array<[number, number]> = [];
  for (let i = 0; i < lats.length; i++) {
    const [tx, ty] = terrariumTileXY(lats[i], lngs[i], TERRARIUM_ELEV_Z);
    xys.push([tx, ty]);
    const key = `${tx}_${ty}`;
    if (!seen.has(key)) { seen.add(key); order.push([tx, ty]); }
  }
  // 2) 有界并发加载（同键仅一次出站）；**超预算即停**（B3665：不再"瓦片数 × 镜像 × 超时"无界叠加）
  let budgetHit = false;
  for (let i = 0; i < order.length; i += TERRARIUM_TILE_CONCURRENCY) {
    if (Date.now() > deadline) { budgetHit = true; break; }
    const chunk = order.slice(i, i + TERRARIUM_TILE_CONCURRENCY);
    // B3665：**单批也不许越过预算**——用 Promise.race 兜住"整批都挂住"的情况
    // （生产里每瓦片有 5s abort，但一"批"仍可能 15s；测试注入的 loader 甚至可能永不返回）
    const remain = Math.max(300, deadline - Date.now());
    /**
     * B4349：**单批超预算也要置 `budgetHit`**。
     * 首版只在"循环开头发现已超期"时置位 —— 若这点位只有一批（≤4 块瓦片），
     * 超时分支跑完循环就结束，`budgetHit` 仍是 false ⇒ 既不冷却也无从解释 12s 的去向。
     */
    const raced = await Promise.race([
      Promise.all(chunk.map(([tx, ty]) => loadTerrariumElevTile(TERRARIUM_ELEV_Z, tx, ty)))
        .then((v) => ({ timedOut: false as const, v })),
      new Promise<{ timedOut: true; v: Array<TerrariumElevTile | null> }>((r) =>
        setTimeout(() => r({ timedOut: true, v: chunk.map(() => null) }), remain)),
    ]);
    if (raced.timedOut) budgetHit = true;
    const loaded = raced.v;
    chunk.forEach(([tx, ty], j) => tiles.set(`${tx}_${ty}`, loaded[j] ?? null));
  }
  /**
   * B4349 —— **预算耗尽也要进冷却**（否则每个请求都重烧一遍满预算）。
   *
   * 实测（2026-11-12 日志窗，真实用户）：`POST /api/dem/elevation` 当日 **1,586 次里 156 次 502（9.8%）**，
   * **失败 p50 = 12,009ms**（＝`ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS` 的宽预算），而成功 p50 = **12ms**。
   * 失败按小时成簇（08/09/12/13/14/15/16 点），说明是上游故障窗口 —— 但**窗口内每次请求都等满 12s**。
   *
   * 根因：全局冷却 `terrariumFailUntil` 只在 `loadTerrariumElevTile` 的"三镜像全败"分支设置；
   * 而"整批太慢、预算先到"这条路径**不设冷却** ⇒ 下一次请求又从零开始烧预算。
   *
   * 处置：预算耗尽且**一块瓦片都没拿到**（`loadedAny === false`）⇒ 记通道级冷却（默认 60s）。
   * 若有瓦片成功、只是个别缺片，仍按 B4171 的**瓦片级**负缓存处理（不误伤其它区域）。
   */
  // 3) 按入参顺序取值（缺瓦片仍返回 null，语义不变）
  // B3620：丢瓦片时记下"缺了多少块"，否则上层只能看到一个 null
  {
    const missing = order.filter(([tx, ty]) => !tiles.get(`${tx}_${ty}`)).length;
    const loadedAny = missing < order.length;
    // B4349：整批太慢且**零命中** ⇒ 通道级冷却（有命中就只算缺片，见上）
    if (budgetHit && !loadedAny) {
      const cd = terrariumFailCooldownMs();
      if (cd > 0) {
        terrariumFailUntil = Date.now() + cd;
        terrariumFailNote = `terrarium 兜底预算耗尽（${Math.round(budgetMs)}ms，${order.length} 块全未取到；冷却 ${Math.round(cd / 1000)}s）`;
      }
    }
    if (missing > 0) {
      elevationFallbackFailNote = budgetHit
        ? `terrarium 兜底预算耗尽（${Math.round(budgetMs)}ms）缺瓦片 ${missing}/${order.length}（z${TERRARIUM_ELEV_Z}）`
        : `terrarium 缺瓦片 ${missing}/${order.length}（z${TERRARIUM_ELEV_Z}）`;
    }
  }
  const out: number[] = [];
  for (let i = 0; i < lats.length; i++) {
    const lat = lats[i];
    const lng = lngs[i];
    const [tx, ty] = xys[i];
    const tile = tiles.get(`${tx}_${ty}`);
    if (!tile) {
      if (!elevationFallbackFailNote) elevationFallbackFailNote = `terrarium 缺瓦片（z${TERRARIUM_ELEV_Z} ${tx}/${ty}）`;
      return null;
    }
    const n = Math.pow(2, TERRARIUM_ELEV_Z);
    const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
    const latRad = (clamped * Math.PI) / 180;
    const xf = (((lng + 180) / 360) * n - tx) * tile.w;
    const yf = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n - ty) * tile.h;
    const px = Math.max(0, Math.min(tile.w - 1, Math.round(xf)));
    const py = Math.max(0, Math.min(tile.h - 1, Math.round(yf)));
    out.push(tile.data[py * tile.w + px]);
  }
  return out;
}
// ═══ B1190 结束 ═══

/** GET /api/dem/elevation：仅提示正确方法（B1852 日志驱动）。
 * 0929/0930 实录 GET 404×37（外部 ip 错误客户端）——返回 405+提示，
 * 让日志可区分「客户端错误」vs「路由缺失」，语义更诚实。 */
tileProxyRouter.get('/api/dem/elevation', (_req: Request, res: ExpressResponse) => {
  res.status(405).json({
    error: 'Method Not Allowed：/api/dem/elevation 仅支持 POST（body { latitude, longitude } 等长数组）',
    hint: '高程批量查询请用 POST JSON；GET 不受支持。',
  });
});

/** POST /api/dem/elevation：批量转发 Open-Meteo（body { latitude, longitude } 等长数值数组） */
tileProxyRouter.post('/api/dem/elevation', async (req: Request, res: ExpressResponse) => {
  if (!isTileProxyEnabled()) {
    return res.status(503).json({ error: '瓦片代理未启用（TILE_PROXY_ENABLED=false）' });
  }
  // B1190：负缓存检查移至 body 校验之后（校验后负缓存分支带 terrarium 兜底），
  // 原置顶检查会使冷却期内请求在兜底前就 502 快败（0919 日志级联场景）。
  const body = (req.body ?? {}) as { latitude?: unknown; longitude?: unknown };
  const lats = body.latitude;
  const lngs = body.longitude;
  if (!Array.isArray(lats) || !Array.isArray(lngs) || lats.length === 0 || lats.length !== lngs.length) {
    return res.status(400).json({ error: 'latitude/longitude 须为等长非空数组' });
  }
  if (lats.length > OPEN_METEO_MAX_POINTS) {
    return res.status(400).json({ error: `单次最多 ${OPEN_METEO_MAX_POINTS} 个点` });
  }
  const validCoord = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
  if (!lats.every(validCoord) || !lngs.every(validCoord)) {
    return res.status(400).json({ error: '坐标须为有限数值' });
  }
  // B3626：先查缓存 —— 高程是地学常量，同一地块反复分析（拖图/复算/多面板）没必要每次出站。
  // 命中即返回（`cache:'hit'`）；部分命中则只向上游请缺失点。
  const cacheSplit = splitByCache(elevationCache, lats as number[], lngs as number[]);
  const allCached = cacheSplit.missing.length === 0;
  // 只向上游请"缺失的那些点"（顺序由 missing 下标保证）
  const upLats = cacheSplit.missing.map((i) => (lats as number[])[i]);
  const upLngs = cacheSplit.missing.map((i) => (lngs as number[])[i]);
  /** 把上游结果与缓存命中合并；上游拿不到时返回 null（不拿 0 冒充高程） */
  const mergeUpstream = (fetched: unknown): number[] | null => mergeAndStore(
    elevationCache, lats as number[], lngs as number[],
    cacheSplit.cached, cacheSplit.missing,
    Array.isArray(fetched) ? (fetched as number[]) : null,
  );
  if (allCached) {
    return res.json({
      elevation: cacheSplit.cached.map((v) => (typeof v === 'number' ? v : NaN)),
      source: 'cache',
      cache: 'hit',
      cachedPoints: lats.length,
    });
  }
  // B1190：Open-Meteo 负缓存冷却中 → terrarium 兜底（校验已完成，逐点 ≤100 点）
  // B3668：但每 `ELEVATION_HALFOPEN_PROBE_MS` 允许一次"半开探测"，成功即回到主源
  const inCooldown = Date.now() < elevationUpstreamFailUntil;
  const halfOpenDue = inCooldown
    && Date.now() >= elevationDailyExhaustedUntil   // B3669：当日额度耗尽期不做无谓探测
    && Date.now() - elevationLastPrimaryAttemptAt >= Math.max(1000, ELEVATION_HALFOPEN_PROBE_MS);
  if (inCooldown && !halfOpenDue) {
    const fbCool = await terrariumElevations(upLats, upLngs, elevationFallbackBudgetMs(true)).catch(() => null);
    const mergedCool = mergeUpstream(fbCool);
    /**
     * B3807：兜底成功时也要说清"**为什么走兜底**"。
     * 实测（2026-10-27）：`/api/health.elevationSource` 里有 `上游 Open-Meteo HTTP 429（当日额度耗尽）`，
     * 但 `/api/dem/elevation` 的 200 响应只有 `source: terrarium / cache: fallback`——
     * 客户端/用户看到的是"数据来了"，看不到"主源今天额度用完了"。**降级可以是正常态，但必须可解释。**
     */
    if (mergedCool) {
      return res.json({
        elevation: mergedCool, source: 'terrarium', cache: 'fallback',
        degraded: true,
        degradedReason: elevationUpstreamFailNote || '上游不可用（已用兜底源）',
        resumeInSec: Math.max(0, Math.round((elevationUpstreamFailUntil - Date.now()) / 1000)),
      });
    }
    // B1368 ③：兑底亦失败 → 延长负缓存（避免冷却过期后循环烧 30s+）
    extendElevationFailCooldownForTest();
    return res.status(502).json(buildElevationFailureBody(
      `上游 Open-Meteo 近期失败（${elevationUpstreamFailNote}），负缓存冷却中，请稍后重试`,
      elevationFallbackFailNote,
      elevationUpstreamFailUntil - Date.now(),
    ));
  }
  /** B3638：主源单飞（同点集只出一趟站）+ 独立 4s 预算；结果（含失败原因）共享给并发调用方 */
  elevationLastPrimaryAttemptAt = Date.now();   // B3668：半开探测/正常请求都算一次尝试
  const flightKey = elevationFlightKey(upLats, upLngs);
  let flight = elevationInflight.get(flightKey);
  if (!flight) {
    flight = (async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), envMs('ELEVATION_PRIMARY_TIMEOUT_MS', 4000));   // B4349：函数读取
      try {
        const r = await outbound('https://api.open-meteo.com/v1/elevation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
          body: JSON.stringify({ latitude: upLats, longitude: upLngs }),
          signal: controller.signal,
        });
        if (!r.ok) {
          let bodyText = '';
          try { bodyText = await r.text(); } catch { /* 读不到就不判定 */ }
          const daily = /Daily API request limit/i.test(bodyText);
          return {
            ok: false as const,
            note: `上游 Open-Meteo HTTP ${r.status}${daily ? '（当日额度耗尽）' : r.status === 429 ? '（限流）' : ''}`,
            dailyExhausted: daily,
          };
        }
        const json = await r.json() as { elevation?: unknown } & Record<string, unknown>;
        if (!json || !Array.isArray(json.elevation) || json.elevation.length !== upLats.length) {
          return { ok: false as const, note: '上游返回格式异常' };
        }
        // 透传其它字段（generationtime_ms 等）：契约与旧实现一致，前端/测试都按"原样透传"依赖
        const { elevation: _drop, ...extra } = json as Record<string, unknown>;
        void _drop;
        return { ok: true as const, elevation: json.elevation as number[], extra };
      } catch {
        return { ok: false as const, note: '请求失败（超时或网络异常）' };
      } finally {
        clearTimeout(timeoutId);
      }
    })();
    elevationInflight.set(flightKey, flight);
    void flight.finally(() => { elevationInflight.delete(flightKey); });
  }
  const primary = await flight;
  if (!primary.ok) {
    {
      const note = primary.note;
      const dailyExhausted = 'dailyExhausted' in primary && primary.dailyExhausted === true;
      if (dailyExhausted) {
        elevationDailyExhaustedUntil = dailyExhaustedUntil(Date.now());
        elevationUpstreamFailUntil = elevationDailyExhaustedUntil;
      } else {
        elevationUpstreamFailUntil = Date.now() + (note.includes('429') ? ELEVATION_429_COOLDOWN_MS : 30_000);
      }
      elevationUpstreamFailNote = note;
      const fb = await terrariumElevations(upLats, upLngs, elevationFallbackBudgetMs(true)).catch(() => null);
      const mergedFb = mergeUpstream(fb);
      if (mergedFb) {
        return res.json({
          elevation: mergedFb, source: 'terrarium', cache: 'fallback',
          degraded: true, // B3807：同上，兜底成功也要带原因
          degradedReason: elevationUpstreamFailNote || '上游不可用（已用兜底源）',
          resumeInSec: Math.max(0, Math.round((elevationUpstreamFailUntil - Date.now()) / 1000)),
        });
      }
      /**
       * B4380 —— **serve-stale**：两源都失败时，若点集里每个点都有（过期的）缓存值，
       * 就返回旧值并**如实标注** `stale:true / staleAgeMs`，而不是让面板完全没高程。
       *
       * 边界：**必须整批都有**才算（部分点有旧值仍 502）—— 混着 NaN 的数组会让调用方以为拿到了完整数据；
       * 且这是"地学常量"才成立：高程年际不变，6 小时前的值在可用性上远好过空手。
       */
      {
        const stale = upLats.map((la, i) => elevationCache.getStale(la, upLngs[i]));
        if (stale.every((x) => x && Number.isFinite(x.v))) {
          elevationStaleServed += 1;
          const values = stale.map((x) => x!.v);
          const maxAgeMs = Math.max(...stale.map((x) => x!.ageMs));
          extendElevationFailCooldownForTest();
          recordElevationFailure(elevationUpstreamFailNote, `${elevationFallbackFailNote}（已用 ${Math.round(maxAgeMs / 60000)} 分钟前缓存）`);
          return res.json({
            elevation: mergeUpstream(values) ?? values,
            source: 'stale-cache',
            cache: 'stale',
            stale: true,
            staleAgeMs: Math.round(maxAgeMs),
            degraded: true,
            degradedReason: `${note}；两源皆失败，已回退到 ${Math.round(maxAgeMs / 60000)} 分钟前的缓存高程`,
            resumeInSec: Math.max(0, Math.round((elevationUpstreamFailUntil - Date.now()) / 1000)),
          });
        }
      }
      /**
       * B4389 —— **最近邻旧值**（比 serve-stale 更宽一档）。
       *
       * 实测（`user_activity-20261113`）：`POST /api/dem/elevation` 失败 **196 次**、**p50 12,009ms**，
       * 而 B4380 的 serve-stale 要求"每个点都有同坐标旧值" —— 用户换地块/拖地图后点位是**新的**，
       * 于是照样 502，还白等满一轮预算。
       * 高程是缓变地学量：300m 内的旧值通常只差几米~几十米 ⇒ 带上**距离与年龄标注**返回，
       * 比"完全没有高程 → 前端退化成合成地形"更接近事实；仍**整批都要有**才算（不许混 NaN）。
       */
      {
        const nearest = upLats.map((la, i) => elevationCache.getNearest(la, upLngs[i], elevationNearestMaxMeters()));
        if (nearest.every((x) => x && Number.isFinite(x.v))) {
          elevationApproxServed += 1;
          const values = nearest.map((x) => x!.v);
          const maxAgeMs = Math.max(...nearest.map((x) => x!.ageMs));
          const maxDistM = Math.max(...nearest.map((x) => x!.distanceM));
          extendElevationFailCooldownForTest();
          recordElevationFailure(elevationUpstreamFailNote, `${elevationFallbackFailNote}（已用最近缓存点近似，最大偏移 ${maxDistM}m）`);
          return res.json({
            elevation: mergeUpstream(values) ?? values,
            source: 'nearest-cache',
            cache: 'approx',
            stale: true,
            approx: true,
            nearestDistanceM: maxDistM,
            staleAgeMs: Math.round(maxAgeMs),
            degraded: true,
            degradedReason: `${note}；两源皆失败，已用 ${maxDistM}m 内最近缓存点近似（缓存约 ${Math.round(maxAgeMs / 60000)} 分钟前）`,
            resumeInSec: Math.max(0, Math.round((elevationUpstreamFailUntil - Date.now()) / 1000)),
          });
        }
      }
      extendElevationFailCooldownForTest();
      // B4349：失败原因留档（日志不存响应体，上游恢复后也要能回答"刚才为什么全挂"）
      recordElevationFailure(elevationUpstreamFailNote, elevationFallbackFailNote);
      return res.status(502).json(buildElevationFailureBody(note, elevationFallbackFailNote, retryAfterMsFromCooldown()));
    }
  }
  {
    {
      elevationUpstreamFailUntil = 0;
      elevationFallbackFailNote = '';
      const mergedOk = mergeUpstream(primary.elevation);
      if (!mergedOk) {
        recordElevationFailure('上游返回格式异常', elevationFallbackFailNote);   // B4349：同口径留档
        return res.status(502).json(buildElevationFailureBody('上游返回格式异常', elevationFallbackFailNote, retryAfterMsFromCooldown()));
      }
      return res.json({ ...(primary.extra ?? {}), elevation: mergedOk, source: 'open-meteo' });
    }
  }
});
