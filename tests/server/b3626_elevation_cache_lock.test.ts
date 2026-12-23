/**
 * B3626 锁：`POST /api/dem/elevation` 必须走**点缓存**（它是真实用户最常打的接口）
 *
 * 证据：`user_activity-20261022..24` 真实请求 728 条里，`POST /api/dem/elevation` **477 次**（是第二名的 10 倍以上），
 * 每次都要等上游 1.1–2.2s，而且会撞 429 限流（客户端为此写了指数退避 + 连续限流降级）。
 * 高程是**地学常量**：同一地块反复分析（拖图/复算/多面板）没有理由每次出站。
 *
 * 锁的重点是"不许用缓存把错误藏起来"：
 *   · 只缓存**有限数值**（NaN 不入缓存）；
 *   · 上游失败且**有未命中点**时仍要如实失败（不能拿 0 或缓存的旧值冒充）；
 *   · 坐标键精度固定（5 位小数 ≈1m），不许粗到把不同采样点混一起；
 *   · 容量有上限（LRU），不许无界增长。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { ElevationCache, elevationKey, splitByCache, mergeAndStore } from '../../server/elevation_cache.ts';

const SRC = readFileSync(path.resolve(process.cwd(), 'server/routes/tile_proxy.ts'), 'utf8');

describe('B3626 高程点缓存', () => {
  it('锁1：命中/未命中与 TTL', () => {
    let t = 1_000_000;
    const c = new ElevationCache({ ttlMs: 1000, maxEntries: 10, now: () => t });
    c.set(39.9, 116.4, 43.5);
    expect(c.get(39.9, 116.4)).toBe(43.5);
    t += 1001;
    expect(c.get(39.9, 116.4)).toBeUndefined(); // 过期
    expect(c.stats().size).toBe(0);
  });

  it('锁2：只缓存有限数值（NaN/Infinity 不入缓存）', () => {
    const c = new ElevationCache();
    c.set(1, 2, NaN);
    c.set(3, 4, Infinity);
    expect(c.size()).toBe(0);
    c.set(5, 6, 0);          // 0 是合法高程（海平面）
    expect(c.get(5, 6)).toBe(0);
  });

  it('锁3：坐标键 5 位小数（≈1m），且负数写法统一', () => {
    expect(elevationKey(39.9000001, 116.4000001)).toBe(elevationKey(39.9, 116.4));
    expect(elevationKey(-33.86882, 151.20929)).toBe('-33.86882,151.20929');
    expect(elevationKey(39.9, 116.4)).not.toBe(elevationKey(39.9001, 116.4)); // 约 11m 差异必须区分
  });

  it('锁4：容量上限 + LRU 淘汰（最久未用的先走）', () => {
    const c = new ElevationCache({ maxEntries: 3, ttlMs: 1e9 });
    c.set(1, 1, 1); c.set(2, 2, 2); c.set(3, 3, 3);
    void c.get(1, 1);            // 1 变成"最近用过"
    c.set(4, 4, 4);              // 应淘汰 2
    expect(c.get(2, 2)).toBeUndefined();
    expect(c.get(1, 1)).toBe(1);
    expect(c.size()).toBe(3);
  });

  it('锁5：部分命中时只请缺失点，合并后顺序与入参一致', () => {
    const c = new ElevationCache();
    c.set(10, 20, 100);
    const lats = [10, 11, 12];
    const lngs = [20, 21, 22];
    const { cached, missing } = splitByCache(c, lats, lngs);
    expect(cached).toEqual([100, undefined, undefined]);
    expect(missing).toEqual([1, 2]);
    const merged = mergeAndStore(c, lats, lngs, cached, missing, [111, 122]);
    expect(merged).toEqual([100, 111, 122]);
    expect(c.get(11, 21)).toBe(111);   // 取回的也已入缓存
  });

  it('锁6：上游失败且有未命中点 → 必须返回 null（不许拿旧值/0 冒充）', () => {
    const c = new ElevationCache();
    c.set(10, 20, 100);
    const lats = [10, 11];
    const lngs = [20, 21];
    const { cached, missing } = splitByCache(c, lats, lngs);
    expect(mergeAndStore(c, lats, lngs, cached, missing, null)).toBeNull();
    expect(mergeAndStore(c, lats, lngs, cached, missing, [1, 2])).toBeNull(); // 长度不符也算失败（missing 只有 1 个）
    // 全部命中时，即使上游没数据也能答（这才是缓存的正当收益）
    const all = splitByCache(c, [10], [20]);
    expect(mergeAndStore(c, [10], [20], all.cached, all.missing, null)).toEqual([100]);
  });

  it('锁7：路由真的接线（全命中短路 + 只请缺失点 + 三处兜底都合并）', () => {
    expect(SRC).toContain("from '../elevation_cache.ts'");
    expect(SRC).toContain("cache: 'hit'");
    expect(SRC).toContain('const upLats = cacheSplit.missing.map');
    // B3699 起兜底预算由调用方传入（主源可用 6s / 不可用 12s）——锁能力：兜底调用仍在
    expect(SRC).toMatch(/terrariumElevations\(upLats, upLngs(, elevationFallbackBudgetMs\(true\))?\)/);
    expect(SRC).toContain('mergeUpstream(fb)');
    // B3638：主源成功路径改为「单飞结果 primary.elevation」，语义不变（只请缺失点 → 合并）
    expect(SRC).toMatch(/mergeUpstream\((primary\.elevation|j\.elevation)\)/);
    // 单飞必须真的存在，且键与缓存同口径（5 位小数）
    expect(SRC).toContain('elevationFlightKey');
    expect(SRC).toContain('const elevationInflight = new Map');
    // 反证：不得再拿完整 lats 去请求上游
    expect(SRC).not.toContain('terrariumElevations(lats as number[], lngs as number[])');
    expect(SRC).not.toContain('body: JSON.stringify({ latitude: lats, longitude: lngs })');
  });
});
