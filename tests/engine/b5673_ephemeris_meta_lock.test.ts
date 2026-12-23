/**
 * B5673（复审 §03 七政）—— 时标/框架/历元/来源必须**随盘输出**（声明，不改算法）。
 * 读者不应从注释里猜"这是 UT 还是 TT、地心还是站心、哪个历元"。
 */
import { describe, it, expect } from 'vitest';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';

const chart = generateAstroChart(
  '1984-12-10T10:00:00', 116.4, 39.9,
  { sourceEdition: 'XMSY_V1_GUJI', siyuAlgorithm: 'GEOCENTRIC_CORRECTED', mansionSystem: 'CLASSICAL_LIMIT', dayNightPrecision: true } as never,
  'Asia/Shanghai', '男', '未婚',
);

describe('B5673 · ephemerisMeta', () => {
  it('五要素齐备：时标/框架/历元/单位/来源', () => {
    const m = chart.ephemerisMeta;
    expect(m).toBeTruthy();
    expect(m!.timeScale).toContain('UTC');
    expect(m!.timeScale).toContain('TT');
    expect(m!.frame).toContain('geocentric');
    expect(m!.frame).toContain('ecliptic');
    expect(m!.epoch).toBe('J2000');
    expect(m!.longitudeUnit).toContain('[0,360)');
    expect(m!.source).toContain('Moshier');
    expect(m!.toleranceDeg).toBeGreaterThan(0);
  });

  it('本次选用口径随盘记录（四余算法/宿度/昼夜判据）', () => {
    expect(chart.ephemerisMeta?.siyuAlgorithm).toBe('GEOCENTRIC_CORRECTED');
    expect(chart.ephemerisMeta?.mansionSystem).toBe('CLASSICAL_LIMIT');
    expect(chart.ephemerisMeta?.dayNightPrecision).toBe(true);
  });

  it('不改变既有字段：jd/真太阳时/星位仍在', () => {
    expect(chart.jd).toBeGreaterThan(2_440_000);
    expect(chart.solarTime).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(Object.keys(chart.stars).length).toBeGreaterThanOrEqual(11);
  });
});
