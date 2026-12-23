/**
 * B4320c —— **空结果缓存 24h** 会把"一次瞬时空响应"锁死一整天（用户反馈"水系遗漏"的另一半原因）
 *
 * 现场（2026-11-11，2km 请求，修 B4320 之后）：
 * ```
 * osmTimings.earlyWaterMs = 3        ← 进程内缓存命中
 * osmTimings.earlyWaterSource = network
 * waterSourceBreakdown = { osm: 0, demInferred: 4 }
 * ```
 * 而同一坐标直接调 `fetchOSMWaterBodies(34.3817, 109.2785, 2480)` 拿到 **15 条水**
 * ⇒ 该 key 里存的是**空数组**，而空结果与正常结果一样缓存 **24 小时**。
 *
 * 处置：空数组只缓存 `OSM_EMPTY_TTL_MS`（默认 10 分钟）；非空仍 24h。判据抽成纯函数。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { describeOsmCacheTtlMs, OSM_EMPTY_TTL_MS } from '../../../src/engine/fengshui/dem_client.ts';

const SRC = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');

describe('B4320c 空 OSM 结果的短 TTL', () => {
  it('① 纯函数：空数组走短 TTL，非空走 24h', () => {
    expect(describeOsmCacheTtlMs([])).toBe(OSM_EMPTY_TTL_MS);
    expect(OSM_EMPTY_TTL_MS).toBeLessThanOrEqual(60 * 60 * 1000);   // 必须远小于一天
    expect(describeOsmCacheTtlMs([{ id: 1 }])).toBe(24 * 60 * 60 * 1000);
    expect(describeOsmCacheTtlMs(null)).toBe(24 * 60 * 60 * 1000);  // 非数组（对象/true）不受影响
  });

  it('② 接线：getOsmCached 用该判定，而不是硬编码 24h', () => {
    const fn = SRC.slice(SRC.indexOf('function getOsmCached('), SRC.indexOf('function setOsmCache('));
    expect(fn).toContain('describeOsmCacheTtlMs(hit.data)');
    expect(fn).not.toContain('Date.now() - hit.ts < OSM_CACHE_TTL');
  });

  it('③ 反证：非空结果绝不能被缩短（否则命中率塌掉）', () => {
    expect(describeOsmCacheTtlMs([1, 2, 3])).toBeGreaterThan(60 * 60 * 1000);
  });

  it('④ 阈值可调且默认 10 分钟', () => {
    expect(SRC).toContain('process.env.OSM_EMPTY_TTL_MS ?? 10 * 60 * 1000');
  });
});
