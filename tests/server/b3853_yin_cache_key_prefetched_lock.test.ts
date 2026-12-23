/**
 * B3853 — 阴宅缓存"装了但没生效"（第 3 次同类）：`prefetched` 整块进 key ⇒ 命中率恒 0
 *
 * 现场（`/api/health.caches.fengshui`）：`requests 2 / hits 0`，而单条 6.1MB（384MB 上限只装几十条）。
 * 与 B3789（range 缓存没接到全部读）、B3831b（命中判定在出口前仍重算）同类：**缓存存在 ≠ 缓存生效**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildYinCacheKeyBody, buildFengshuiCacheKey, demFingerprintParts } from '../../server/fengshui_cache';

const mk = (pref?: unknown, demData: number[] = [1, 2]) => ({
  latitude: 34.38, longitude: 109.27, radiusKm: 2,
  dem: { width: 2, data: demData },
  ...(pref ? { prefetched: pref } : {}),
});
const keyOf = (o: Record<string, unknown>) => buildFengshuiCacheKey('yin', buildYinCacheKeyBody(o));

describe('B3853 阴宅缓存 key 与 prefetched', () => {
  it('锁1：prefetched **内容**变化不改变 key（否则每次分析都是新 key ⇒ 永远 miss）', () => {
    const a = keyOf(mk({ osmWaterBodies: [{ a: 1 }] }));
    const b = keyOf(mk({ osmWaterBodies: [{ a: 2 }], osmRoads: [{ b: 3 }], at: 123 }));
    expect(a).toBe(b);
  });

  it('锁2：prefetched **存在与否**仍分桶（两段式 Pass1/Pass2 不互相污染）', () => {
    expect(keyOf(mk({ osmWaterBodies: [] }))).not.toBe(keyOf(mk(undefined)));
  });

  it('锁3：DEM 内容指纹仍入 key（换数据源/回退必须分桶——那才是影响结论的主因）', () => {
    expect(keyOf(mk(undefined, [1, 2]))).not.toBe(keyOf(mk(undefined, [9, 9])));
    const body = buildYinCacheKeyBody({ ...mk(undefined, [1, 2]) });
    expect(body.demHash).toBeTruthy();
    expect(body.prefetchedPresent).toBe(0);
    expect(buildYinCacheKeyBody({ ...mk({ a: 1 }) }).prefetchedPresent).toBe(1);
  });

  it('锁4：`prefetched` 的大对象不再进 keyBody（内存与指纹都变轻）', () => {
    const big = { osmWaterBodies: Array.from({ length: 50 }, (_, i) => ({ id: i, coords: [i, i] })) };
    const body = buildYinCacheKeyBody({ ...mk(big) });
    expect(body.prefetched).toBeUndefined();
    expect(JSON.stringify(body).length).toBeLessThan(500);
  });
});

describe('B3853b 缓存"装了但从不命中"要能自己报警（第三次同类）', () => {
  it('锁5：巡检规则存在、阈值可覆盖、判据是 requests 够多且 hits 恒 0', () => {
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(patrol).toContain('cacheMinReq: Number(process.env.PATROL_CACHE_MIN_REQ || 20),');
    expect(patrol).toContain("add('warn', 'cache_no_hit'");
    expect(patrol).toContain('fsCache.requests >= TH.cacheMinReq && fsCache.hits === 0');
  });

  it('锁6：诊断入口（FS_CACHE_DEBUG）在案，且能拆 DEM 数值/元数据', () => {
    const server = fs.readFileSync('server.ts', 'utf8');
    expect(server).toContain("if (process.env.FS_CACHE_DEBUG === '1') {");
    expect(server).toContain('[fs-cache] key=');
    const cache = fs.readFileSync('server/fengshui_cache.ts', 'utf8');
    expect(cache).toContain('export function demFingerprintParts');
  });

  it('锁7：demFingerprintParts 把"数值"与"元数据"分开（实测结论依赖这个拆分）', () => {
    const dem = { width: 2, height: 2, data: [1, 2, 3, 4], bbox: [0, 0, 1, 1], resolution: 30, metadata: { source: 'a' } };
    const p1 = demFingerprintParts(dem);
    const p2 = demFingerprintParts({ ...dem, metadata: { source: 'b' } }); // 只换来源
    const p3 = demFingerprintParts({ ...dem, data: [1, 2, 3, 5] });        // 只换数值
    expect(p1.dataHash).toBe(p2.dataHash);   // 数值相同
    expect(p1.metaHash).not.toBe(p2.metaHash); // 元数据不同
    expect(p1.dataHash).not.toBe(p3.dataHash);
  });
});
