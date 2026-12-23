// ═══════════════════════════════════════════════════════════════
// 缓存管理聚合层：把服务端磁盘缓存 / 内存 TTL 缓存 / 数据文件 / 计数器
// 统一为「分区」注册表，供 adminRouter 的 /api/admin/cache/* 端点与前端
// 「缓存与存储」Tab 消费。数据文件区只读（delete/clear 返回 403）。
// 内存缓存区由 server.ts 启动时 registerMemoryCache；磁盘/数据/计数器
// 在模块加载时内置注册（registerBuiltins，模块末尾执行）。
// ═══════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import {
  geoCacheStats, geoMemCacheStats, listGeoCacheCells, deleteGeoCacheCell,
  clearGeoMemCache, clearGeoDiskCache, sweepGeoDiskCache,
} from './geo_cache_store.ts';
import {
  tileMemCacheStats, tileDiskStats, listTileDiskEntries, deleteTileDiskEntry,
  clearTileDiskCache, clearTileMemCaches, sweepTileDiskCache,
} from './routes/tile_proxy.ts';
import {
  demCacheStats, listDemCacheEntries, deleteDemCacheEntry,
  clearDemMemState, clearDemDiskCache, cleanupOldDemCache,
} from './routes/dem_proxy.ts';
import { geoProxyMemCacheStats, geoProxyMemCacheKeys } from './routes/geo_proxy.ts';
import { storeFilePath, activityLogDir, profilesFilePath } from './data_store.ts';
import { configFilePath } from './config_store.ts';
import { knowledgeBaseFilePath } from './knowledge_base.ts';
import { caseFilePath } from './case_store.ts';
import { chatLogDir } from './chat_log_store.ts';
import { verifyCodeCount } from './verify_codes.ts';

/** 条目元数据（disk/mem/data 枚举统一形态；bytes/mtimeMs/ageMs 仅 disk/data 有） */
export interface CacheEntryMeta {
  key: string;
  bytes?: number;
  mtimeMs?: number;
  ageMs?: number;
}

/** 内存 TTL 缓存注册项 */
export interface MemCacheReg {
  id: string;
  label: string;
  max: number;
  ttlMs: number;
  size: () => number;
  keys: () => string[];
  get: (key: string) => unknown;
  delete: (key: string) => boolean;
  clear: () => void;
  /** C1 命中率统计 */
  stats?: () => { hits: number; requests: number };
}

/** 磁盘缓存注册项（clearMem 可选：清磁盘后同步清内存；sweep 可选：过期清扫） */
export interface DiskCacheReg {
  id: string;
  label: string;
  ttlMs?: number;
  stats: () => { files: number; bytes: number; extras?: Record<string, string | number> };
  list: (limit?: number) => CacheEntryMeta[];
  deleteEntry: (key: string) => boolean;
  clearAll: () => number;
  clearMem?: () => void;
  sweep?: () => number;
}

/** 磁盘注册项与其已计算的 stats 配对（getStorageOverview 一次性扫描后共享给分类聚合，消除重复磁盘扫描） */
type DiskStatsWithReg = { reg: DiskCacheReg; stats: ReturnType<DiskCacheReg['stats']> };

/** 数据文件读取结果（只读） */
export type DataReadResult =
  | { ok: true; bytes?: number; content: string; totalLines?: number; truncated?: boolean }
  | { ok: false; code?: number; error: string };

/** 数据文件注册项（只读：list 枚举 + read 读取内容） */
export interface DataFileReg {
  id: string;
  label: string;
  list: () => CacheEntryMeta[];
  read: (name: string) => DataReadResult;
}

/** 进程内计数器注册项（仅计数） */
export interface CounterReg {
  id: string;
  label: string;
  count: () => number;
}

const memRegs: MemCacheReg[] = [];
const diskRegs: DiskCacheReg[] = [];
const dataRegs: DataFileReg[] = [];
const counterRegs: CounterReg[] = [];

export function registerMemoryCache(reg: MemCacheReg): void { memRegs.push(reg); }
export function registerDiskCache(reg: DiskCacheReg): void { diskRegs.push(reg); }
export function registerDataFile(reg: DataFileReg): void { dataRegs.push(reg); }
export function registerCounter(reg: CounterReg): void { counterRegs.push(reg); }

/** 内置注册：磁盘缓存 3 区 + 数据文件 7 项 + 计数器 1 项（内存区由 server.ts 注册） */
function registerBuiltins(): void {
  registerDiskCache({
    id: 'geo',
    label: '地理网格缓存 geo_cache',
    ttlMs: 24 * 60 * 60 * 1000,
    stats: () => {
      const s = geoCacheStats();
      const m = geoMemCacheStats();
      return {
        files: s.cells,
        bytes: s.diskBytes,
        extras: {
          requests: s.requests, hits: s.hits, outbound: s.outbound,
          elements: s.elements, partialCells: s.partialCells,
          memEntries: m.entries, memMax: m.max,
          hitRate: s.requests > 0 ? `${((s.hits / s.requests) * 100).toFixed(1)}%` : '-',
        },
      };
    },
    list: (limit) => listGeoCacheCells(limit).map(c => ({
      key: `${c.fingerprint}:${c.cellKey}`, bytes: c.bytes, mtimeMs: c.mtimeMs, ageMs: Date.now() - c.mtimeMs,
    })),
    deleteEntry: (key) => {
      const idx = key.indexOf(':');
      if (idx <= 0) return false;
      return deleteGeoCacheCell(key.slice(0, idx), key.slice(idx + 1));
    },
    clearAll: () => clearGeoDiskCache(),
    clearMem: () => clearGeoMemCache(),
    sweep: () => sweepGeoDiskCache(),
  });

  registerDiskCache({
    id: 'tile',
    label: '地图瓦片缓存 tile_cache',
    ttlMs: 24 * 60 * 60 * 1000,
    stats: () => {
      const s = tileDiskStats();
      const m = tileMemCacheStats();
      return { files: s.files, bytes: s.bytes, extras: { tileMemEntries: m.tileEntries, geocodeMemEntries: m.geocodeEntries, memMax: m.max } };
    },
    list: (limit) => listTileDiskEntries(limit),
    deleteEntry: (key) => deleteTileDiskEntry(key),
    clearAll: () => clearTileDiskCache(),
    clearMem: () => clearTileMemCaches(),
    sweep: () => sweepTileDiskCache(),
  });

  registerDiskCache({
    id: 'dem',
    label: '高程缓存 dem_cache',
    ttlMs: 30 * 24 * 60 * 60 * 1000,
    stats: () => {
      const s = demCacheStats();
      return { files: s.files, bytes: s.bytes, extras: { imageMemEntries: s.imageEntries, failCooldownEntries: s.failCooldownEntries, imageMax: s.imageMax } };
    },
    list: (limit) => listDemCacheEntries(limit),
    deleteEntry: (key) => deleteDemCacheEntry(key),
    clearAll: () => clearDemDiskCache(),
    clearMem: () => clearDemMemState(),
    sweep: () => cleanupOldDemCache(),
  });

  // ── 地理要素代理响应缓存（只读透传统计；缓存本体在 geo_proxy.ts 模块内） ──
  registerMemoryCache({
    id: 'mem-geo-proxy',
    label: '地理要素代理响应缓存（Overpass/高德）',
    max: 40,
    ttlMs: 30 * 60 * 1000,
    size: () => geoProxyMemCacheStats().entries,
    keys: () => geoProxyMemCacheKeys(),
    get: () => null,
    delete: () => false,
    clear: () => {},
  });

  // ── 数据文件区（只读） ──
  /** 单 JSON 文件数据项（config/license/knowledge/case/profiles） */
  const singleFile = (filePath: () => string, label: string): DataFileReg => ({
    id: `data-${label}`,
    label: path.basename(filePath()),
    list: () => {
      try {
        const p = filePath();
        if (!fs.existsSync(p)) return [];
        const st = fs.statSync(p);
        return [{ key: path.basename(p), bytes: st.size, mtimeMs: st.mtimeMs, ageMs: Date.now() - st.mtimeMs }];
      } catch { return []; }
    },
    read: () => {
      try {
        const p = filePath();
        if (!fs.existsSync(p)) return { ok: false, error: '文件不存在' };
        const st = fs.statSync(p);
        const raw = fs.readFileSync(p, 'utf8');
        return { ok: true, bytes: st.size, content: raw.slice(0, 200000), truncated: raw.length > 200000 };
      } catch (e) { return { ok: false, error: e instanceof Error ? e.message : '读取失败' }; }
    },
  });
  registerDataFile(singleFile(storeFilePath, 'license'));
  registerDataFile(singleFile(configFilePath, 'config'));
  registerDataFile(singleFile(knowledgeBaseFilePath, 'knowledge'));
  registerDataFile(singleFile(caseFilePath, 'case'));
  registerDataFile(singleFile(profilesFilePath, 'profiles'));

  /** 按日 JSONL 目录（chat-log / activity；read 取尾部 60 行，防大文件整读） */
  const jsonlDir = (dirPath: () => string, label: string): DataFileReg => ({
    id: `data-${label}`,
    label,
    list: () => {
      const out: CacheEntryMeta[] = [];
      try {
        if (!fs.existsSync(dirPath())) return out;
        for (const name of fs.readdirSync(dirPath())) {
          if (!name.endsWith('.jsonl')) continue;
          try {
            const st = fs.statSync(path.join(dirPath(), name));
            out.push({ key: name, bytes: st.size, mtimeMs: st.mtimeMs, ageMs: Date.now() - st.mtimeMs });
          } catch { /* 并发删除跳过 */ }
        }
      } catch { /* 目录不可读 */ }
      out.sort((a, b) => (b.mtimeMs ?? 0) - (a.mtimeMs ?? 0));
      return out;
    },
    read: (name) => {
      try {
        const p = path.join(dirPath(), name);
        if (!fs.existsSync(p)) return { ok: false, error: '文件不存在' };
        const st = fs.statSync(p);
        const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean);
        const tail = lines.slice(-60);
        return { ok: true, bytes: st.size, content: tail.join('\n'), totalLines: lines.length, truncated: lines.length > 60 };
      } catch (e) { return { ok: false, error: e instanceof Error ? e.message : '读取失败' }; }
    },
  });
  registerDataFile(jsonlDir(chatLogDir, 'chat-log'));
  registerDataFile(jsonlDir(activityLogDir, 'activity'));

  // ── 计数器区 ──
  registerCounter({ id: 'verify-code', label: '兑换码校验计数器', count: () => verifyCodeCount() });
}

/** 业务分类 → 内存注册 id 映射（server.ts 注册实例 + 内置注册统一归纳） */
const MEM_CATEGORY_BY_ID: Record<string, string> = {
  'mem-engine-result': 'engine-result',
  'mem-base-chart': 'base-chart',
  'mem-audit-snapshot': 'audit-snapshot',
  'mem-fengshui': 'fengshui',
  'mem-geo-proxy': 'map-data',
};
/** 业务分类 → 磁盘注册 id 映射 */
const DISK_CATEGORY_BY_ID: Record<string, string> = {
  geo: 'map-data',
  tile: 'map-data',
  dem: 'map-data',
};

/** 业务分类元信息（展示标签 / 说明） */
const CATEGORY_META: Record<string, { label: string; desc: string }> = {
  'engine-result': { label: '引擎推算结果', desc: '单引擎分析结果去重（/api/analyze/*，50 条 / 10 分钟）' },
  'base-chart': { label: '基础命盘', desc: '七政基础盘 5 引擎共享去重，structuredClone 防污染（50 条 / 10 分钟）' },
  'audit-snapshot': { label: '审计快照', desc: 'AI 审计序列化快照复用（50 条 / 10 分钟）' },
  fengshui: { label: '风水四模块', desc: '阳宅 / 气流（门店·居家）/ 阴宅 / 罗盘分析结果（50 条 / 10 分钟）' },
  'map-data': { label: '地图数据', desc: 'geo/tile/dem 磁盘缓存（24h / 24h / 30 天）+ 代理响应缓存（40 条 / 30 分钟）' },
};

/** 业务分类汇总（分类归纳结果，供 /api/admin/cache/overview 与前端分类表消费） */
export interface CacheCategory {
  id: string;
  label: string;
  kind: 'mem' | 'disk' | 'mixed';
  count: number;
  bytes: number | null;
  ttlMs: number | null;
  max: number | null;
  members: string[];
  desc: string;
}

/** 需求⑥ Task 1.5：缓存分类归纳——内存/磁盘注册区归入业务分类（引擎推算/基础命盘/审计快照/风水/地图数据） */
export function getCacheCategories(precomputedDiskStats?: DiskStatsWithReg[]): CacheCategory[] {
  const acc = new Map<string, { members: string[]; count: number; bytes: number | null; memTtlMs: number | null; diskMaxTtlMs: number | null; max: number | null; kinds: Set<'mem' | 'disk'> }>();
  const ensure = (id: string) => {
    let a = acc.get(id);
    if (!a) { a = { members: [], count: 0, bytes: 0, memTtlMs: null, diskMaxTtlMs: null, max: null, kinds: new Set() }; acc.set(id, a); }
    return a;
  };
  for (const m of memRegs) {
    const cat = MEM_CATEGORY_BY_ID[m.id];
    if (!cat) continue;
    const a = ensure(cat);
    a.members.push(m.id);
    a.count += m.size();
    a.memTtlMs = m.ttlMs;
    a.max = (a.max ?? 0) + m.max;
    a.kinds.add('mem');
  }
  // 磁盘区 stats：优先复用 getStorageOverview 预计算的同一份结果（W1 消除重复全量扫描）
  const statsByReg = new Map(precomputedDiskStats?.map(pp => [pp.reg, pp.stats]) ?? []);
  for (const d of diskRegs) {
    const cat = DISK_CATEGORY_BY_ID[d.id];
    if (!cat) continue;
    const a = ensure(cat);
    a.members.push(d.id);
    const s = statsByReg.get(d) ?? d.stats();
    a.count += s.files;
    a.bytes = (a.bytes ?? 0) + (s.bytes ?? 0);
    if (d.ttlMs != null) a.diskMaxTtlMs = Math.max(a.diskMaxTtlMs ?? 0, d.ttlMs);
    a.kinds.add('disk');
  }
  const order = ['engine-result', 'base-chart', 'audit-snapshot', 'fengshui', 'map-data'];
  return order.map((id) => {
    const meta = CATEGORY_META[id] ?? { label: id, desc: '' };
    const a = acc.get(id);
    if (!a) return { id, label: meta.label, kind: 'mixed', count: 0, bytes: null, ttlMs: null, max: null, members: [], desc: meta.desc };
    const kinds = [...a.kinds];
    return {
      id, label: meta.label,
      kind: kinds.length > 1 ? 'mixed' : kinds[0],
      count: a.count,
      bytes: a.kinds.has('disk') ? a.bytes : null,
      // mixed（含磁盘持久层）取磁盘成员最长 TTL（磁盘决定数据留存上限）；纯内存取内存 TTL
      ttlMs: a.kinds.has('disk') ? a.diskMaxTtlMs : a.memTtlMs,
      max: a.max,
      members: a.members,
      desc: meta.desc,
    };
  });
}

/** 概览：四区各自汇总（无副作用） */
export function getStorageOverview() {
  // W1：磁盘区先一次性扫描，分区视图与分类聚合共享同一份结果（消除每次请求的双倍全量扫描）
  const diskStats: DiskStatsWithReg[] = diskRegs.map(r => ({ reg: r, stats: r.stats() }));
  return {
    mem: memRegs.map(r => {
      const s = r.stats?.();
      return {
        id: r.id, label: r.label, max: r.max, ttlMs: r.ttlMs, entries: r.size(),
        ...(s ? { requests: s.requests, hits: s.hits, hitRate: s.requests > 0 ? `${((s.hits / s.requests) * 100).toFixed(1)}%` : '-' } : {}),
      };
    }),
    disk: diskStats.map(({ reg: r, stats }) => ({ id: r.id, label: r.label, ttlMs: r.ttlMs ?? null, ...stats })),
    data: dataRegs.map(r => {
      const items = r.list();
      return { id: r.id, label: r.label, files: items.length, bytes: items.reduce((s, f) => s + (f.bytes ?? 0), 0) };
    }),
    counter: counterRegs.map(r => ({ id: r.id, label: r.label, count: r.count() })),
    categories: getCacheCategories(diskStats),
  };
}

/** 条目枚举：disk/mem/data 支持；counter 无条目返回 []；limit 默认 100 上限 1000 */
export function listEntries(section: string, limit = 100): CacheEntryMeta[] {
  const n = Math.min(Math.max(1, limit), 1000);
  const d = diskRegs.find(r => r.id === section);
  if (d) return d.list(n);
  const m = memRegs.find(r => r.id === section);
  if (m) return m.keys().map(key => ({ key })).slice(0, n);
  const df = dataRegs.find(r => r.id === section);
  if (df) return df.list().slice(0, n);
  return [];
}

/** 单条目详情：disk → 元数据；mem → 值摘要；data → 文件内容（只读） */
export function getEntryDetail(section: string, key: string):
  | { ok: true; kind: 'disk'; meta: CacheEntryMeta }
  | { ok: true; kind: 'mem'; meta: CacheEntryMeta; content: string }
  | DataReadResult
  | { ok: false; code?: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) {
    const meta = d.list(10000).find(e => e.key === key);
    return meta ? { ok: true, kind: 'disk', meta } : { ok: false, error: '条目不存在' };
  }
  const m = memRegs.find(r => r.id === section);
  if (m) {
    if (!m.keys().includes(key)) return { ok: false, error: '条目不存在' };
    return { ok: true, kind: 'mem', meta: { key }, content: summarizeValue(m.get(key)) };
  }
  const df = dataRegs.find(r => r.id === section);
  if (df) return df.read(key);
  return { ok: false, code: 404, error: '未知分区' };
}

/** 值摘要：JSON 序列化，超 2000 字符截断 */
function summarizeValue(v: unknown): string {
  let raw: string;
  try { raw = typeof v === 'string' ? v : JSON.stringify(v); }
  catch { raw = String(v); }
  if (raw.length > 2000) return `${raw.slice(0, 2000)}\n…（已截断，共 ${raw.length} 字符）`;
  return raw;
}

/** 删除单条目：disk/mem 可删；data/counter 只读返回 403 */
export function deleteEntry(section: string, key: string):
  | { ok: true; data: { hit: boolean } }
  | { ok: false; code: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) return { ok: true, data: { hit: d.deleteEntry(key) } };
  const m = memRegs.find(r => r.id === section);
  if (m) return { ok: true, data: { hit: m.delete(key) } };
  const df = dataRegs.find(r => r.id === section);
  if (df) return { ok: false, code: 403, error: '数据文件区只读，禁止删除' };
  if (counterRegs.some(r => r.id === section)) return { ok: false, code: 403, error: '计数器只读，禁止删除' };
  return { ok: false, code: 404, error: '未知分区' };
}

/** 清空分区：disk/mem 可清（disk 返回删除文件数）；data/counter 只读返回 403 */
export function clearSection(section: string):
  | { ok: true; data: { removed: number } }
  | { ok: false; code: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) {
    const removed = d.clearAll();
    d.clearMem?.();
    return { ok: true, data: { removed } };
  }
  const m = memRegs.find(r => r.id === section);
  if (m) { m.clear(); return { ok: true, data: { removed: 0 } }; }
  const df = dataRegs.find(r => r.id === section);
  if (df) return { ok: false, code: 403, error: '数据文件区只读，禁止清空' };
  if (counterRegs.some(r => r.id === section)) return { ok: false, code: 403, error: '计数器只读，禁止清空' };
  return { ok: false, code: 404, error: '未知分区' };
}

/** 清理过期：仅注册了 sweep 的磁盘分区支持；其余 400 */
export function sweepSection(section: string):
  | { ok: true; data: { removed: number } }
  | { ok: false; code: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) {
    if (!d.sweep) return { ok: false, code: 400, error: '该分区无定期清扫逻辑' };
    return { ok: true, data: { removed: d.sweep() } };
  }
  return { ok: false, code: 400, error: '仅磁盘缓存分区支持清扫' };
}

/** 测试隔离：清空注册表并重新内置注册（缓存测试 beforeEach 调用；内存区由测试自行注册） */
export function resetCacheAdminForTest(): void {
  memRegs.length = 0;
  diskRegs.length = 0;
  dataRegs.length = 0;
  counterRegs.length = 0;
  registerBuiltins();
}

// 模块加载即内置注册（磁盘 3 区 / 数据 7 项 / 计数器 1 项）
registerBuiltins();
