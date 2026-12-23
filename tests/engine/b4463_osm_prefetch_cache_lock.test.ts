/**
 * B4463 —— 浏览器侧 OSM 预取**没有缓存**（同地块反复分析每次都重查 Overpass）
 *
 * 取证（`yin_perf-20261116.jsonl`，真实用户）：同一座秦始皇陵连续三次 `prefetchMs 8,135 / 7,946`，
 * 而服务端 OSM 缓存 24h、同 key 第二次 0ms（B4306）⇒ 差异全在浏览器侧。
 *
 * 判据：
 *  ① 键量化（3 位小数≈111m / 半径 100m）+ 版本前缀；非法入参 ⇒ null（不缓存）；
 *  ② **只缓存三件套齐全**的结果（任一件 null 不写）——否则瞬时失败被 24h TTL 固化（B4356 同族）；
 *     空数组是**合法结论**（"这一带确实没有"），必须可缓存；
 *  ③ 读：版本不符 / 结构坏 / 超过 1 天 ⇒ miss（不抛）；
 *  ④ 写：不齐全 ⇒ skipped-incomplete；>800KB ⇒ skipped-too-large；正常 ⇒ saved（带两层 TTL）；
 *  ⑤ **反证**：bump 版本后旧条目必须 miss；2 天前条目必须过期；
 *  ⑥ 接线：`useYinAnalysis` 里 read 在 fetch 之前、write 在三件套之后、命中只标 `slowest:'idb'`（不许写 0ms）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  osmPrefetchCacheKey, isCacheableOsmBundle, readOsmPrefetch, writeOsmPrefetch,
  OSM_PREFETCH_CACHE_VERSION, OSM_PREFETCH_TTL_DAYS, OSM_PREFETCH_MAX_BYTES,
} from '../../src/engine/fengshui/yin/osm_prefetch_cache';

const HOOK = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');

class MemStore {
  m = new Map<string, unknown>();
  lastOpts: { memoryTtl?: number; persistentTtl?: number } | undefined;
  throwOnSet = false;
  async get(k: string) { return this.m.has(k) ? this.m.get(k) : null; }
  async set(k: string, v: unknown, o?: { memoryTtl?: number; persistentTtl?: number }) {
    if (this.throwOnSet) throw new Error('boom');
    this.lastOpts = o;
    this.m.set(k, v);
  }
}

const bundle = (over: Partial<{ water: unknown; roads: unknown; bridgeTower: unknown }> = {}) => ({
  water: [{ id: 'w1', path: [[34, 109]] }],
  roads: [{ id: 'r1' }],
  bridgeTower: { bridges: [], towers: [], railways: [], buildings: [] },
  ...over,
});

describe('B4463 OSM 预取缓存', () => {
  it('① 键：量化 + 版本；非法入参 ⇒ null', () => {
    const a = osmPrefetchCacheKey({ lat: 34.38174, lng: 109.27851, waterRadius: 2000, nearRadius: 2000 })!;
    // 相距约 40m、半径差 10m ⇒ 同一个键（否则"差一点就 miss"等于没缓存）
    const b = osmPrefetchCacheKey({ lat: 34.3821, lng: 109.2789, waterRadius: 2010, nearRadius: 1990 })!;
    expect(a).toBe(b);
    expect(a.startsWith(`osm-prefetch:${OSM_PREFETCH_CACHE_VERSION}:`)).toBe(true);
    // 半径差 >100m ⇒ 不同键（范围变了不能复用）
    expect(osmPrefetchCacheKey({ lat: 34.3817, lng: 109.2785, waterRadius: 4000, nearRadius: 2000 })).not.toBe(a);
    for (const bad of [
      { lat: NaN, lng: 109, waterRadius: 2000, nearRadius: 2000 },
      { lat: 91, lng: 109, waterRadius: 2000, nearRadius: 2000 },
      { lat: 34, lng: 109, waterRadius: 0, nearRadius: 2000 },
      { lat: 34, lng: 109, waterRadius: 2000, nearRadius: -1 },
    ]) expect(osmPrefetchCacheKey(bad as never)).toBeNull();
  });

  it('② 只缓存齐全结果；空数组是合法结论', () => {
    expect(isCacheableOsmBundle(bundle() as never)).toBe(true);
    expect(isCacheableOsmBundle(bundle({ water: [] , roads: [] } as never) as never)).toBe(true);
    expect(isCacheableOsmBundle(bundle({ water: null }) as never)).toBe(false);
    expect(isCacheableOsmBundle(bundle({ roads: null }) as never)).toBe(false);
    expect(isCacheableOsmBundle(bundle({ bridgeTower: null }) as never)).toBe(false);
    expect(isCacheableOsmBundle(null)).toBe(false);
  });

  it('③ 读：版本/结构/过期都当 miss（不抛）', async () => {
    const st = new MemStore();
    const key = 'k';
    const now = 1_700_000_000_000;
    expect(await writeOsmPrefetch(st as never, key, bundle() as never, now)).toBe('saved');
    const hit = await readOsmPrefetch(st as never, key, now + 1000)!;
    expect(hit!.ageMs).toBe(1000);
    expect((hit!.bundle.roads as unknown[]).length).toBe(1);
    // 版本不符
    st.m.set(key, { v: 'v0', savedAt: now, bundle: bundle() });
    expect(await readOsmPrefetch(st as never, key, now)).toBeNull();
    // 结构坏
    st.m.set(key, { v: OSM_PREFETCH_CACHE_VERSION, savedAt: now, bundle: { water: null } });
    expect(await readOsmPrefetch(st as never, key, now)).toBeNull();
    // 垃圾
    st.m.set(key, 'not-an-object');
    expect(await readOsmPrefetch(st as never, key, now)).toBeNull();
  });

  it('④ 写：不齐全/超大/异常 都返回可诊断结果，且 TTL 两层都设了', async () => {
    const st = new MemStore();
    expect(await writeOsmPrefetch(st as never, 'k1', bundle({ roads: null }) as never)).toBe('skipped-incomplete');
    const huge = bundle({ water: Array.from({ length: 20000 }, (_, i) => ({ i, pad: 'x'.repeat(40) })) });
    expect(await writeOsmPrefetch(st as never, 'k2', huge as never)).toBe('skipped-too-large');
    expect(await writeOsmPrefetch(st as never, 'k3', bundle() as never)).toBe('saved');
    expect(st.lastOpts?.persistentTtl).toBe(OSM_PREFETCH_TTL_DAYS);
    expect(st.lastOpts?.memoryTtl).toBeGreaterThan(0);
    st.throwOnSet = true;
    expect(await writeOsmPrefetch(st as never, 'k4', bundle() as never)).toBe('error');
  });

  it('⑤ 反证：过期条目必须 miss，且 TTL 常量就是 1 天', async () => {
    expect(OSM_PREFETCH_TTL_DAYS).toBe(1);
    expect(OSM_PREFETCH_MAX_BYTES).toBe(800 * 1024);
    const st = new MemStore();
    const now = 1_700_000_000_000;
    await writeOsmPrefetch(st as never, 'k', bundle() as never, now);
    expect(await readOsmPrefetch(st as never, 'k', now + 86400_000 + 1)).toBeNull();
    expect(await readOsmPrefetch(st as never, 'k', now + 86400_000 - 1)).not.toBeNull();
  });

  /**
   * ⑦ 真机证据（缺文件则 skip）：`probe_b4463_osm_prefetch_cache.mjs` 跑两轮
   * （中间只删报告缓存、保留 osm-prefetch:*），断言第二轮的 `slowest==='idb'` 且 prefetchMs 明显下降，
   * 并且 IDB 里**确实有** `osm-prefetch:v1:*` 条目。
   */
  it('⑦ 真机证据：第二轮命中 idb 且 IDB 有条目', () => {
    const p = 'docs/evidence/_tmp_b4463_osm_prefetch_cache.json';
    if (!fs.existsSync(p)) return;
    const e = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(e.ok).toBe(true);
    expect(e.pass2.prefetchParts?.slowest).toBe('idb');
    expect(e.pass1.prefetchParts?.slowest).not.toBe('idb');   // 第一轮必须真的出网
    expect(e.pass2.prefetchMs).toBeLessThan(e.pass1.prefetchMs);
    expect(e.idbAfterPass2.keys.length).toBeGreaterThanOrEqual(1);
    expect(String(e.idbAfterPass2.keys[0].key)).toMatch(/^osm-prefetch:v1:/);
    expect(e.idbAfterPass2.keys[0].savedAt).toBeTypeOf('number');
  });

  it('⑥ 接线：先读后取、齐全才写、命中标 idb', () => {
    const iRead = HOOK.indexOf('readOsmPrefetch(cacheManager');
    const iFetch = HOOK.indexOf('fetchOsmBundleMerged({');
    const iWrite = HOOK.indexOf('writeOsmPrefetch(osmCacheStore');
    expect(iRead).toBeGreaterThan(0);
    expect(iFetch).toBeGreaterThan(iRead);                  // 读缓存必须在取数之前
    expect(iWrite).toBeGreaterThan(iFetch);                 // 写缓存必须在拿到三件套之后
    expect(HOOK).toContain("prefetchParts = { slowest: 'idb' }");
    expect(HOOK).not.toContain("slowest: 'idb', waterMs: 0");
  });
});
