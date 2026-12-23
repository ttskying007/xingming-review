/**
 * B4463 —— **浏览器侧 OSM 预取没有缓存**：同一地块反复分析，每次都重新查 Overpass。
 *
 * 实测（`yin_perf-20261116.jsonl`，真实用户非探针）：同一座秦始皇陵连续三次分析
 * ```
 * prefetchMs 8,135 / 7,946 ｜ demMs 4,008 / 4,648 ｜ client total 9,223 / 8,071
 * ```
 * 而服务端 OSM 缓存是 24h（`OSM_CACHE_TTL`，B4306 已验证同 key 第二次 0ms）——
 * **浏览器侧每次都从头查**，因为预取结果没有落任何地方。B4306 把"浏览器 IDB 跨会话复用"登记为下一步，本批落地。
 *
 * 设计（三条硬约束）：
 *  ① **只缓存"三件套齐全"的结果**：任一件为 null（网络失败）就不写。
 *     否则一次瞬时失败会被 24h TTL 固化 —— 与 B4356「负缓存把整次分析锁死」同族。
 *  ② **键带上解析口径版本**：解析字段变了（下次有人改解析器）必须 bump `OSM_PREFETCH_CACHE_VERSION`，
 *     否则会命中旧口径数据而没有提示（同 `FS_ENGINE_CACHE_VERSION` 的道理）。
 *  ③ 坐标/半径**量化后再入键**（3 位小数≈111m、半径 100m）：与服务器 `osmCacheKey` 同口径，
 *     避免"差 40m 就 miss"导致缓存形同虚设（B4308 的教训是反过来：键量化了，查询值也要对齐）。
 */
export const OSM_PREFETCH_CACHE_VERSION = 'v1';
/** 与服务端 `OSM_CACHE_TTL`（24h）对齐；页面内再用内存层 10 分钟。 */
export const OSM_PREFETCH_TTL_DAYS = 1;
export const OSM_PREFETCH_MEMORY_TTL_MS = 10 * 60 * 1000;
/** 单条上限：水体带 path 时可能几百 KB，超过就不缓存（不值得占配额）。 */
export const OSM_PREFETCH_MAX_BYTES = 800 * 1024;

export interface OSMStoreLike {
  get(key: string): Promise<unknown | null>;
  set(key: string, data: unknown, opts?: { memoryTtl?: number; persistentTtl?: number }): Promise<void>;
}

export interface OSMBundleLike {
  water: unknown;
  roads: unknown;
  bridgeTower: unknown;
}

const q3 = (v: number): string => String(Math.round(v * 1000) / 1000);
const q100 = (v: number): string => String(Math.round(v / 100) * 100);

/** 键：`osm-prefetch:<version>:<lat3>:<lng3>:<waterR100>:<nearR100>`；非法入参返回 null（不缓存） */
export function osmPrefetchCacheKey(p: {
  lat: number; lng: number; waterRadius: number; nearRadius: number;
}): string | null {
  const nums = [p.lat, p.lng, p.waterRadius, p.nearRadius];
  if (!nums.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
  if (Math.abs(p.lat) > 90 || Math.abs(p.lng) > 180) return null;
  if (p.waterRadius <= 0 || p.nearRadius <= 0) return null;
  return `osm-prefetch:${OSM_PREFETCH_CACHE_VERSION}:${q3(p.lat)}:${q3(p.lng)}:${q100(p.waterRadius)}:${q100(p.nearRadius)}`;
}

/**
 * "可以缓存"的判据：三件套都拿到（数组/对象，且数组不必非空 —— 空数组是**合法结论**：
 * "这一带确实没有水体/道路"，与服务端 `allEmpty` 缓存同口径）。
 */
export function isCacheableOsmBundle(b: OSMBundleLike | null | undefined): b is OSMBundleLike {
  if (!b) return false;
  if (!Array.isArray(b.water) || !Array.isArray(b.roads)) return false;
  if (!b.bridgeTower || typeof b.bridgeTower !== 'object') return false;
  return true;
}

export function estimateOsmBundleBytes(b: unknown): number {
  try { return JSON.stringify(b).length * 2; } catch { return Number.POSITIVE_INFINITY; }
}

interface CachedPayload {
  v: string;
  savedAt: number;
  bundle: OSMBundleLike;
}

/** 读：结构/版本不符一律当 miss（不抛，缓存坏了不能影响分析） */
export async function readOsmPrefetch(
  store: OSMStoreLike, key: string, now = Date.now(),
): Promise<{ bundle: OSMBundleLike; ageMs: number } | null> {
  try {
    const raw = await store.get(key);
    if (!raw || typeof raw !== 'object') return null;
    const p = raw as Partial<CachedPayload>;
    if (p.v !== OSM_PREFETCH_CACHE_VERSION) return null;
    if (typeof p.savedAt !== 'number' || !Number.isFinite(p.savedAt)) return null;
    if (!isCacheableOsmBundle(p.bundle)) return null;
    const ageMs = Math.max(0, now - p.savedAt);
    if (ageMs > OSM_PREFETCH_TTL_DAYS * 86400_000) return null;
    return { bundle: p.bundle, ageMs };
  } catch { return null; }
}

export type OsmCacheWriteResult = 'saved' | 'skipped-incomplete' | 'skipped-too-large' | 'error';

/** 写：只写齐全结果；超限/异常一律放弃（下次分析重新取，不影响正确性） */
export async function writeOsmPrefetch(
  store: OSMStoreLike, key: string, bundle: OSMBundleLike, now = Date.now(),
): Promise<OsmCacheWriteResult> {
  if (!isCacheableOsmBundle(bundle)) return 'skipped-incomplete';
  const payload: CachedPayload = { v: OSM_PREFETCH_CACHE_VERSION, savedAt: now, bundle };
  if (estimateOsmBundleBytes(payload) > OSM_PREFETCH_MAX_BYTES) return 'skipped-too-large';
  try {
    await store.set(key, payload, {
      memoryTtl: OSM_PREFETCH_MEMORY_TTL_MS,
      persistentTtl: OSM_PREFETCH_TTL_DAYS,
    });
    return 'saved';
  } catch { return 'error'; }
}
