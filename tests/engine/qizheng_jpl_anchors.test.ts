/**
 * 批次 78：七政七曜 JPL Horizons 黄金锚点回归
 *
 * 锚点来源：JPL Horizons API（DE441），QUANTITIES=31 ObsEcLon（地心视黄经、
 * equinox-of-date、光行差修正），CENTER='500@399'。
 * 历元：1984-12-10T02:00:00 UTC = JD 2446044.583333（案例 A 男命出生时刻，
 * 北京时 10:00；锚点值实测于 2026-09，用户授权自做外部依赖项）。
 * 容差 0.02°：Moshier 星历与 DE441 的理论残差上界（实测最大 0.0102° 为太阴）。
 */
import { describe, it, expect } from 'vitest';
import {
  getUtcFromLocal,
  getJulianDayFromUtc,
  calculateHighPrecisionOrbitalPositions,
} from '../../src/engine/astro_ephemeris.ts';

const JPL_ANCHORS_19841210T0200Z: Record<string, number> = {
  '太阳': 258.1963824,
  '太阴': 97.6702129,
  '水星': 268.3597129,
  '金星': 301.1057201,
  '火星': 318.4008061,
  '木星': 286.4951908,
  '土星': 232.4440824,
};

const JPL_ANCHORS_19910719T0400Z: Record<string, number> = {
  '太阳': 116.0159069,
  '太阴': 212.2690155,
  '水星': 142.2490164,
  '金星': 154.2421539,
  '火星': 152.2408224,
  '木星': 138.0794210,
  '土星': 304.0881436,
};

describe('批次78 七政七曜 JPL DE441 锚点（1984-12-10T02:00Z）', () => {
  const utc = getUtcFromLocal('1984-12-10 10:00', 'Asia/Shanghai');
  const jd = getJulianDayFromUtc(utc);
  const positions = calculateHighPrecisionOrbitalPositions(jd, 116.4, 39.9);

  it('JD 历元正确', () => {
    expect(utc.toISOString()).toBe('1984-12-10T02:00:00.000Z');
    expect(jd).toBeCloseTo(2446044.583333, 5);
  });

  for (const [name, anchor] of Object.entries(JPL_ANCHORS_19841210T0200Z)) {
    it(`${name} 黄经与 JPL 锚点差 < 0.02°`, () => {
      const lon = positions[name]?.longitude;
      expect(lon).toBeDefined();
      const diff = Math.abs(((lon! - anchor + 540) % 360) - 180);
      expect(diff).toBeLessThan(0.02);
    });
  }

  // 历元 2：1991-07-19T04:00Z（案例 B 女命出生时刻；1991-07 处于中国夏令时 1986-1991，
  // 民钟 13:00 = UTC+9 → 04:00Z，引擎 DST 换算与四柱午时自洽）
  const utc2 = getUtcFromLocal('1991-07-19 13:00', 'Asia/Shanghai');
  const jd2 = getJulianDayFromUtc(utc2);
  const positions2 = calculateHighPrecisionOrbitalPositions(jd2, 116.4, 39.9);

  it('历元 2 JD 正确（含中国夏令时换算）', () => {
    expect(utc2.toISOString()).toBe('1991-07-19T04:00:00.000Z');
    expect(jd2).toBeCloseTo(2448456.666667, 5);
  });

  for (const [name, anchor] of Object.entries(JPL_ANCHORS_19910719T0400Z)) {
    it(`历元2 ${name} 黄经与 JPL 锚点差 < 0.02°`, () => {
      const lon = positions2[name]?.longitude;
      expect(lon).toBeDefined();
      const diff = Math.abs(((lon! - anchor + 540) % 360) - 180);
      expect(diff).toBeLessThan(0.02);
    });
  }
});
