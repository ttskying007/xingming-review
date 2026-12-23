/**
 * B432 真太阳时/均时差（EoT）双实现对拍
 *
 * 引擎实现：calculateTrueSolarTime（src/engine/astro_ephemeris.ts）= Meeus 28.3 型
 * NOAA 低精度式（y·sin2L0 − 2e·sinM + …），LMT=UTC+经度/15。
 * 独立推导：EoT = 4·(L0 − α_apparent) 分钟，α 由 Moshier 星历 apparent 太阳黄经
 * 经黄赤转换求得（astro_ephemeris.sunApparentLongitudeDeg，B400/B403 已对拍），
 * 忽略章动/光行差细项（≈±1.2s）与 L0 简式差，理论互差 <10s。
 * 外部锚（Wikipedia "Equation of time" 表，引 USNO）：极小 −14m15s @ 2/11、
 * 极大 +16m25s @ 11/3。
 */
import { describe, it, expect } from 'vitest';
import {
  calculateTrueSolarTime,
  getJulianDayFromUtc,
  sunApparentLongitudeDeg,
} from '../../src/engine/astro_ephemeris';

function indieEotMinutes(jd: number): number {
  const t = (jd - 2451545.0) / 36525.0;
  const L0 = (280.46646 + 36000.76983 * t + 0.0003032 * t * t) % 360;
  const lam = sunApparentLongitudeDeg(jd);
  const eps = (23.439291 - 0.0130042 * t) * (Math.PI / 180);
  const lamR = (lam * Math.PI) / 180;
  const alpha = (Math.atan2(Math.cos(eps) * Math.sin(lamR), Math.cos(lamR)) * 180) / Math.PI;
  let diff = L0 - ((alpha + 360) % 360);
  while (diff > 180) diff -= 360;
  while (diff < -180) diff += 360;
  return diff * 4;
}

describe('B432 均时差 EoT 双实现对拍', () => {
  it('引擎 NOAA 式 vs Moshier 独立推导：1900-2100 每月双采样互差 <30s', () => {
    let maxDiff = 0;
    for (let year = 1900; year <= 2100; year++) {
      for (let month = 1; month <= 12; month++) {
        for (const day of [5, 20]) {
          const d = new Date(Date.UTC(year, month - 1, day, 6, 0, 0));
          const eng = calculateTrueSolarTime(d, 0).eotMinutes;
          const ind = indieEotMinutes(getJulianDayFromUtc(d));
          maxDiff = Math.max(maxDiff, Math.abs(eng - ind) * 60);
        }
      }
    }
    expect(maxDiff, `最大互差 ${maxDiff.toFixed(2)}s`).toBeLessThan(30);
  });

  it('外部锚：2024 年 EoT 极小 ≈ −14m15s @2/11、极大 ≈ +16m25s @11/3（当日扫描）', () => {
    // 2/11 当日扫描取极小
    let minEot = Infinity;
    for (let h = 0; h < 24; h++) {
      const d = new Date(Date.UTC(2024, 1, 11, h, 0, 0));
      minEot = Math.min(minEot, calculateTrueSolarTime(d, 0).eotMinutes);
    }
    // 11/3 当日扫描取极大
    let maxEot = -Infinity;
    for (let h = 0; h < 24; h++) {
      const d = new Date(Date.UTC(2024, 10, 3, h, 0, 0));
      maxEot = Math.max(maxEot, calculateTrueSolarTime(d, 0).eotMinutes);
    }
    // −14m15s = −14.25 min；容差 ±0.15 min（极值时刻不在整点+简式精度）
    expect(minEot).toBeGreaterThan(-14.4);
    expect(minEot).toBeLessThan(-14.1);
    // +16m25s = +16.4167 min；容差 ±0.15 min
    expect(maxEot).toBeGreaterThan(16.27);
    expect(maxEot).toBeLessThan(16.57);
  });

  it('经度项：东经 120° 真太阳时 = UTC+8h+EoT（上海 2024-11-03 验证）', () => {
    const d = new Date(Date.UTC(2024, 10, 3, 4, 0, 0)); // 北京时间 12:00
    const r = calculateTrueSolarTime(d, 120);
    const expected = 12 + 16.489 / 60; // 12h + EoT
    expect(Math.abs(r.trueSolarClockDecimal - expected)).toBeLessThan(1 / 60); // <1 分钟
    expect(r.eotMinutes).toBeGreaterThan(16);
    expect(r.eotMinutes).toBeLessThan(17);
  });
});
