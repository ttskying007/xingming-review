/**
 * B3387：风水服务端缓存版本闸门锁
 *
 * 由来：B3385 加入平原零脉兜底后，实机重复分析同一坐标仍显示「龙脉 0 条」——
 * 排查发现是 `fengshuiCache`（TTL 10min）按「端点+入参+DEM 指纹」命中旧报告，
 * 引擎算法已变但缓存键未变 → 用户拿不到新算法的结果（也误导了验证）。
 *
 * 规则：任何影响阴宅/阳宅结果的引擎改动，必须 bump `FS_ENGINE_CACHE_VERSION`。
 * 本锁锁住「版本格式 + 当前值」，改动时须显式改它（防止忘记 bump）。
 */
import { describe, it, expect } from 'vitest';
import { FS_ENGINE_CACHE_VERSION, buildFengshuiCacheKey } from '../../server/fengshui_cache';

describe('B3387 风水缓存版本闸门', () => {
  it('锁1：版本格式 YYYY-MM-DD-N', () => {
    expect(FS_ENGINE_CACHE_VERSION).toMatch(/^\d{4}-\d{2}-\d{2}-\d+$/);
  });

  it('锁2：当前版本已覆盖平洋龙法批次（不得回退到 2026-10-09-1）', () => {
    expect(FS_ENGINE_CACHE_VERSION).not.toBe('2026-10-09-1');
    expect(FS_ENGINE_CACHE_VERSION >= '2026-10-21-7').toBe(true);
  });

  it('锁3：不同端点/入参生成不同 key，版本参与 key', () => {
    const a = buildFengshuiCacheKey('yin', { lat: 1 });
    const b = buildFengshuiCacheKey('yang', { lat: 1 });
    expect(a).not.toBe(b);
    expect(a).toContain(`fs:yin:${FS_ENGINE_CACHE_VERSION}:`);
  });
});
