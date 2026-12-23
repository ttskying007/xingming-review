/**
 * 评审修复 2：yin 客户端持久缓存仅缓存「真实 DEM 分析」结果。
 * 覆盖（纯函数）：
 * - isRealDemData：DEM 缺失 / synthetic 降级 → false（结果不入缓存），真实数据源 → true；
 * - isRealDemCacheEntry：读取路径只接受带 __yinRealDem 标记的条目（旧格式/降级条目拒绝复用）。
 */
import { describe, it, expect } from 'vitest';
import { isRealDemData, isRealDemCacheEntry } from '../../src/components/panels/yin/useYinAnalysis';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import type { DEMMetadata } from '../../src/engine/fengshui/yin/terrain';

function mkDem(meta?: DEMMetadata): DEMGrid {
  return { width: 2, height: 2, data: new Float32Array([1, 2, 3, 4]), bbox: [1, 2, 3, 4], resolution: 30, metadata: meta };
}

describe('yin 缓存降级防护（评审修复 2）', () => {
  it('isRealDemData：DEM 缺失（拉取失败走降级路径）→ false，结果不入缓存', () => {
    expect(isRealDemData(undefined)).toBe(false);
  });

  it('isRealDemData：synthetic 合成降级 DEM → false（metadata.synthetic 或 source=synthetic）', () => {
    const synMeta: DEMMetadata = {
      source: 'synthetic', actualResolution: 30, validRate: 1, degraded: true,
      synthetic: true, warning: '所有真实数据源不可用', quality: { source: '合成地形', resolution: 30, validRate: 1, estimatedAccuracy: 999, level: 'low' },
    };
    expect(isRealDemData(mkDem(synMeta))).toBe(false);
    expect(isRealDemData(mkDem({ source: 'synthetic', actualResolution: 30, validRate: 1, degraded: true }))).toBe(false);
  });

  it('isRealDemData：真实数据源 → true（含无 metadata 的历史形态）', () => {
    const realMeta: DEMMetadata = {
      source: 'copernicus-gl30', actualResolution: 30, validRate: 1, degraded: false,
      quality: { source: 'Copernicus GLO-30', resolution: 30, validRate: 1, estimatedAccuracy: 4, level: 'high' },
    };
    expect(isRealDemData(mkDem(realMeta))).toBe(true);
    expect(isRealDemData(mkDem())).toBe(true); // metadata 可选：无 metadata 视为真实数据
  });

  it('isRealDemCacheEntry：仅接受带 __yinRealDem 标记且含 report 的条目（拒绝旧格式/降级条目）', () => {
    expect(isRealDemCacheEntry({ __yinRealDem: true, report: { ok: 1 } })).toBe(true);
    expect(isRealDemCacheEntry({ report: { ok: 1 } })).toBe(false); // 旧格式（修复前写入，含降级结果）
    expect(isRealDemCacheEntry({ __yinRealDem: true })).toBe(false);
    expect(isRealDemCacheEntry({ __yinRealDem: true, report: null })).toBe(false);
    expect(isRealDemCacheEntry(null)).toBe(false);
  });
});
