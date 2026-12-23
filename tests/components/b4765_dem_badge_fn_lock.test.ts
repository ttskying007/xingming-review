/**
 * B4765 —— 地形来源徽标的纯函数判据（合成/降级/正常三态）。
 */
import { describe, it, expect } from 'vitest';
import { buildDemBadge } from '../../src/components/panels/yin/yin_dem_badge';

describe('B4765 buildDemBadge', () => {
  it('① synthetic ⇒ 明写"仅供演示、不可替代真实测绘"', () => {
    const b = buildDemBadge({ metadata: { synthetic: true } });
    expect(b?.tone).toBe('warn');
    expect(b?.text).toContain('仅供演示');
    expect(b?.text).toContain('不可替代真实测绘');
  });

  it('② degraded（非合成）⇒ 原因 + 有效分辨率', () => {
    const b = buildDemBadge({ effectiveResolutionM: 227.3, metadata: { degraded: true, degradationReason: '分辨率从30m扩大至227m' } });
    expect(b?.text).toContain('DEM 降级');
    expect(b?.text).toContain('分辨率从30m扩大至227m');
    expect(b?.text).toContain('有效 227m');
  });

  it('③ 正常 DEM / 无 metadata ⇒ null（不天挂警告）', () => {
    expect(buildDemBadge({ metadata: { synthetic: false, degraded: false, source: 'copernicus-gl30' } })).toBeNull();
    expect(buildDemBadge(null)).toBeNull();
    expect(buildDemBadge({})).toBeNull();
  });

  it('④ 原因过长截断到 48 字（防徽标撑爆）', () => {
    const long = 'X'.repeat(120);
    const b = buildDemBadge({ metadata: { degraded: true, degradationReason: long } });
    expect((b?.text ?? '').length).toBeLessThan(80);
  });
});
