/**
 * 批次42 回归：起运精确节气时刻迭代求解（findSolarLongitudeEpochUtc）
 * 旧均匀速率估算（30°×24.345h）近日点/远日点偏差 ±1 天 ≈ ±4 个月起运岁数；
 * 迭代法收敛至分钟级。锚点：2024 立春 16:27 CST、2024 小暑 22:20 CST（权威历表），
 * 低阶解析式允许 ±20 分钟截断误差。
 */
import { describe, it, expect } from 'vitest';
import { findSolarLongitudeEpochUtc, sunApparentLongitudeDeg, getJulianDayFromUtc } from '../../src/engine/astro_ephemeris';

describe('起运精确节气时刻（批次42）', () => {
  it('迭代自洽：解出时刻的太阳黄经 = 目标黄经（<1e-4°）', () => {
    for (const deg of [315, 105, 255, 45]) {
      const epoch = findSolarLongitudeEpochUtc(deg, new Date(Date.UTC(2024, 0, 20)));
      const jd = getJulianDayFromUtc(epoch);
      const L = sunApparentLongitudeDeg(jd);
      const diff = Math.abs(((L - deg + 540) % 360) - 180);
      expect(diff).toBeLessThan(1e-4);
    }
  });

  it('2024 立春锚点：与权威 16:27 CST 偏差 <20 分钟', () => {
    const epoch = findSolarLongitudeEpochUtc(315, new Date(Date.UTC(2024, 0, 20)));
    const expected = Date.UTC(2024, 1, 4, 8, 27); // 16:27 CST
    expect(Math.abs(epoch.getTime() - expected)).toBeLessThan(20 * 60000);
  });

  it('2024 小暑锚点：与权威 22:20 CST 偏差 <20 分钟', () => {
    const epoch = findSolarLongitudeEpochUtc(105, new Date(Date.UTC(2024, 6, 3)));
    const expected = Date.UTC(2024, 6, 6, 14, 20); // 22:20 CST
    expect(Math.abs(epoch.getTime() - expected)).toBeLessThan(20 * 60000);
  });
});
