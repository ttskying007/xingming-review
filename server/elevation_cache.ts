/**
 * B3626 — 高程点缓存（`POST /api/dem/elevation` 是**真实用户最常打的一个接口**）
 *
 * 证据（`user_activity-20261022..24` 真实请求 728 条）：`POST /api/dem/elevation` **477 次**，
 * 远超其它端点；而每次都是同步等上游 Open-Meteo 往返（实测 1.1–2.2s），还会撞 429 限流
 * （客户端因此写了指数退避 + `MAX_CONSECUTIVE_429` 降级逻辑）。
 *
 * 高程是**几乎不变的地学常量**：同一地点一年内不会变一次。风水面板反复分析同一地块、
 * 拖动/复算时都会重复请求同一批坐标 —— 完全没必要每次都出站。
 *
 * 设计（刻意保守）：
 *  - 键 = 坐标四舍五入到 5 位小数（≈1m），够细不会把不同采样点混在一起；
 *  - TTL 默认 6 小时、容量默认 20,000 点（LRU 淘汰），内存量级 ~1MB；
 *  - **只缓存有限数值**（NaN/undefined 不入缓存，避免把"这次上游缺数据"固化下来）；
 *  - 全部命中时不发上游请求，响应标 `cache: 'hit'`。
 */

export interface ElevationCacheOptions {
  /** 条目存活时间（毫秒） */
  ttlMs?: number;
  /** 最大条目数（超过按 LRU 淘汰） */
  maxEntries?: number;
  /** 可注入时钟（测试用） */
  now?: () => number;
}

interface Entry {
  v: number;
  exp: number;
}

/** 坐标键：5 位小数（≈1m），并统一负数写法 */
export function elevationKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

export class ElevationCache {
  private map = new Map<string, Entry>();
  private readonly ttlMs: number;
  private readonly maxEntries: number;
  private readonly now: () => number;
  private hits = 0;
  private misses = 0;

  constructor(opts: ElevationCacheOptions = {}) {
    this.ttlMs = opts.ttlMs ?? 6 * 60 * 60 * 1000;
    this.maxEntries = opts.maxEntries ?? 20_000;
    this.now = opts.now ?? (() => Date.now());
  }

  get(lat: number, lng: number): number | undefined {
    const k = elevationKey(lat, lng);
    const e = this.map.get(k);
    if (!e) { this.misses += 1; return undefined; }
    if (e.exp <= this.now()) { this.map.delete(k); this.misses += 1; return undefined; }
    // LRU：命中后移到末尾
    this.map.delete(k);
    this.map.set(k, e);
    this.hits += 1;
    return e.v;
  }

  /**
   * B4380 —— **过期也能取**（serve-stale 用）。
   *
   * 场景：`/api/dem/elevation` 两个源都失败（open-meteo 429 + terrarium 全败）时，
   * 直接 502 会让面板**完全没有高程**；而高程是"几乎不变的地学常量"，
   * 用 6 小时前的旧值 + **如实标注 `stale:true, staleAgeMs`** 比空手而归更有用。
   *
   * 注意：**只读不删**（过期条目的清理仍由 `get()` 负责），也不计入 hits/misses（避免污染命中率）。
   */
  getStale(lat: number, lng: number): { v: number; ageMs: number } | undefined {
    const e = this.map.get(elevationKey(lat, lng));
    if (!e || !Number.isFinite(e.v)) return undefined;
    return { v: e.v, ageMs: Math.max(0, this.now() - (e.exp - this.ttlMs)) };
  }

  /**
   * B4389 —— **最近邻旧值**（比 serve-stale 更宽的一档兜底）。
   *
   * B4380 的 `getStale()` 只对**同一坐标**有效；而实际请求多是"新点位"（换地块/拖地图），
   * 于是两源皆败时仍然 502（当天 196 次、p50 **12s**，用户白等）。
   * 高程是缓变地学量：300m 内的旧值通常只差几米~几十米，**带着距离标注**给出去，
   * 比"完全没有高程 → 前端退化成合成地形"更接近事实。
   *
   * 判据：只接受 `maxMeters` 内的最近一条；返回 `distanceM` 与 `ageMs`，
   * 调用方**必须**把它们写进响应（`approx:true, nearestDistanceM`）与降级文案 —— 近似不许静默。
   */
  getNearest(lat: number, lng: number, maxMeters = 300): { v: number; ageMs: number; distanceM: number } | undefined {
    let best: { v: number; ageMs: number; distanceM: number } | undefined;
    const cosLat = Math.cos((lat * Math.PI) / 180) || 1;
    for (const [k, e] of this.map) {
      if (!Number.isFinite(e.v)) continue;
      const [ea, eb] = k.split(',');
      const cLat = Number(ea);
      const cLng = Number(eb);
      if (!Number.isFinite(cLat) || !Number.isFinite(cLng)) continue;
      const dN = (cLat - lat) * 111_320;
      const dE = (cLng - lng) * 111_320 * cosLat;
      const d = Math.hypot(dN, dE);
      if (d > maxMeters) continue;
      if (!best || d < best.distanceM) {
        best = { v: e.v, ageMs: Math.max(0, this.now() - (e.exp - this.ttlMs)), distanceM: Math.round(d) };
      }
    }
    return best;
  }

  set(lat: number, lng: number, v: number): void {
    if (typeof v !== 'number' || !Number.isFinite(v)) return; // 只缓存有效数值
    const k = elevationKey(lat, lng);
    this.map.delete(k);
    this.map.set(k, { v, exp: this.now() + this.ttlMs });
    while (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next();
      if (oldest.done) break;
      this.map.delete(oldest.value);
    }
  }

  size(): number { return this.map.size; }
  stats(): { size: number; hits: number; misses: number } {
    return { size: this.map.size, hits: this.hits, misses: this.misses };
  }
  clear(): void { this.map.clear(); this.hits = 0; this.misses = 0; }
}

export interface SplitResult {
  /** 与入参等长：命中处为数值，未命中处为 undefined */
  cached: Array<number | undefined>;
  /** 需要向上游请求的下标 */
  missing: number[];
}

/** 把一批点按"缓存是否命中"拆开（纯函数，便于单测） */
export function splitByCache(cache: ElevationCache, lats: number[], lngs: number[]): SplitResult {
  const cached: Array<number | undefined> = new Array(lats.length).fill(undefined);
  const missing: number[] = [];
  for (let i = 0; i < lats.length; i += 1) {
    const v = cache.get(lats[i], lngs[i]);
    if (typeof v === 'number') cached[i] = v;
    else missing.push(i);
  }
  return { cached, missing };
}

/** 把上游取回的值合并进结果并按序写入缓存（纯函数） */
export function mergeAndStore(
  cache: ElevationCache,
  lats: number[],
  lngs: number[],
  cached: Array<number | undefined>,
  missing: number[],
  fetched: number[] | null | undefined,
): number[] | null {
  if (!fetched || fetched.length !== missing.length) {
    // 上游不可用：只有**全部命中**才算成功，否则如实失败（不拿 0 冒充高程）
    if (missing.length === 0) return cached.map((v) => (typeof v === 'number' ? v : NaN));
    return null;
  }
  const out = cached.slice();
  missing.forEach((idx, j) => {
    const v = fetched[j];
    out[idx] = v;
    cache.set(lats[idx], lngs[idx], v);
  });
  return out.map((v) => (typeof v === 'number' ? v : NaN));
}

/** 进程级单例（路由与测试各自可控） */
export const elevationCache = new ElevationCache();
