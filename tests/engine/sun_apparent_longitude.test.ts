/**
 * 太阳视黄经章动+光行差回归测试（三系审计批次 75）。
 *
 * 背景：旧实现太阳视黄经=几何+中心差（未加章动 Δψ 主项与光行差 −20.4898″/R），
 * 节气时刻系统偏差 −2~−15 分钟（探针 2024/1990/2015/2020 四节气点实测）。
 * 修复：sunApparentLongitudeDeg 与 calculateAnalyticalPositions 太阳段加
 * Meeus Ch.22 章动主项 + Ch.25 光行差（公开天文标准）。
 *
 * 验证锚点：2024 春分（太阳视黄经 0°）历表值 2024-03-20 03:06 UTC（广泛引用，
 * 含 ΔT≈69s 建模；本实现未建 ΔT，容差 3 分钟）。
 */
import { describe, it, expect } from 'vitest';
import { sunApparentLongitudeDeg, findSolarLongitudeEpochUtc, calculateAnalyticalPositions } from '../../src/engine/astro_ephemeris';

describe('太阳视黄经章动+光行差（批次75 回归）', () => {
  it('2024 春分（视黄经 0°）时刻≈2024-03-20 03:06 UTC（±3min）', () => {
    const epoch = findSolarLongitudeEpochUtc(0, new Date('2024-03-01T00:00:00Z'));
    const expected = Date.UTC(2024, 2, 20, 3, 6, 0);
    expect(Math.abs(epoch.getTime() - expected)).toBeLessThan(3 * 60 * 1000);
  });

  it('光行差+章动使视黄经较几何黄经系统性偏负（区间 −40″~+18″）', () => {
    // 光行差恒负 ≈−20.5″；章动 −18″~+18″ → 合计约 −39″~−2″（2000-2030 区间）
    for (const jd of [2451545, 2460389.63, 2475000]) {
      const t = (jd - 2451545.0) / 36525.0;
      const M = ((357.52911 + 35999.05029 * t - 0.0001537 * t * t) % 360) * Math.PI / 180;
      const L0 = ((280.46646 + 36000.76983 * t) % 360 + 360) % 360;
      const C = (1.914602 - 0.004817 * t) * Math.sin(M) + 0.019993 * Math.sin(2 * M);
      const geom = ((L0 + C) % 360 + 360) % 360;
      const app = sunApparentLongitudeDeg(jd);
      let d = ((app - geom) % 360 + 540) % 360 - 180;
      expect(d).toBeLessThan(0.001); // <3.6″，方向为负（本区间章动为负相）
      expect(d).toBeGreaterThan(-0.012); // >−43″
    }
  });

  it('calculateAnalyticalPositions 太阳段与 sunApparentLongitudeDeg 同口径', () => {
    for (const jd of [2451545.0, 2460389.63, 2458768.5]) {
      const pos = calculateAnalyticalPositions(jd);
      expect(Math.abs(pos['太阳'].longitude - sunApparentLongitudeDeg(jd))).toBeLessThan(0.005);
    }
  });
});
