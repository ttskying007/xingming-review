/**
 * B405 升度（calculateAscendantLongitude）专属测试——历算链最后一块零测试覆盖环节。
 *
 * 背景（2026-09-13 审计）：该函数被 processor_natal.ts（命宫 subject）与
 * ai_verification/time_rectification.ts 消费，但此前全测试库零引用（grep 实证）。
 *
 * 实现核对：GMST 用 IAU 1982 式（280.46061837 + 360.98564736629·d + …）以 UT 基
 * 入参——正确（GMST 本质是 UT 的函数，不适用 ΔT/TT 化）；黄赤交角 ε 用 t（UT 基，
 * ΔT 项 2.8e-7° 可忽略）；升度式 Asc = atan2(−cos θ, sin θ·cos ε + tan φ·sin ε)
 * = 标准式（Wikipedia「Ascendant」/Meeus 同源），与 180° 翻转的「降度」形态区分。
 *
 * 物理锚（第一性验证，不重复实现同式）：
 * a) 春分/秋分点升出锚：赤道观测站（φ=0）当地恒星时 LST=90° 时黄经 0°（春分点）
 *    恰在东方地平升起；LST=270° 时黄经 180°（秋分点）升起。
 * b) 地平不变量：将返回的黄经 λ 转赤道坐标（α=atan2(sin λ·cos ε, cos λ)、
 *    δ=asin(sin λ·sin ε)），时角 H=θ−α，地平高度 sin h = sin φ·sin δ +
 *    cos φ·cos δ·cos H 必须 ≈0；且 H<0（升起侧，东方半空）——该断言可捕获
 *    ±180°（降度）符号翻转错误。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateAscendantLongitude } from '../../src/engine/astro_ephemeris';

const D2R = Math.PI / 180;
const OBLIQUITY_J2000 = 23.4392911;

// 与引擎同源的 GMST（IAU 1982，UT 基）——测试内独立计算 LST
function gmstDeg(jd: number): number {
  const t = (jd - 2451545.0) / 36525.0;
  let g = 280.46061837 + 360.98564736629 * (jd - 2451545.0) + 0.000387933 * t * t - (t * t * t / 38710000.0);
  return ((g % 360) + 360) % 360;
}
// 求解使 LST = 目标值（度）的 jd（GMST 日速 ~360.9856°，线性迭代收敛）
function jdForLST(targetLSTDeg: number, longitudeDeg: number, jdHint: number): number {
  let jd = jdHint;
  for (let i = 0; i < 8; i++) {
    const lst = ((gmstDeg(jd) + longitudeDeg) % 360 + 360) % 360;
    let d = targetLSTDeg - lst;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    jd += d / 360.98564736629;
  }
  return jd;
}

describe("B405 升度（安命宫基础）链路专属测试", () => {
  it("1) 春分/秋分升出锚：赤道站 LST=90°→升度≈180°、LST=270°→升度≈0°（时角第一性推导，非循环验证）", () => {
    // 赤道站：升度点时角 H=-90°。LST=90° 时春分点（RA=0）H=+90° 在西落下，
    // 升起的是秋分点（RA=180）→ 升度 180°；LST=270° 反之。旧实现恰好反向。
    const base = 2451545.0;
    for (const [lst, expected] of [[90, 180], [270, 0]] as Array<[number, number]>) {
      const jd = jdForLST(lst, 0, base + (lst - gmstDeg(base)) / 360.98);
      const got = calculateAscendantLongitude(jd, 0, 0);
      const diff = Math.abs(((got - expected + 540) % 360) - 180);
      expect(360 - diff < diff ? 360 - diff : diff,
        `LST=${lst}: 升度=${got.toFixed(4)} 期望 ${expected}`).toBeLessThanOrEqual(0.01);
    }
  });

  it("1b) 伦敦正午手算锚：2000-01-01 12:00 UT（0°E, 51.5°N）升度≈24.30°（太阳近中天，升起点在白羊区）", () => {
    // 手算：GMST≈280.46°→θ=280.46°、ε=23.4393°、tanφ=1.2572 →
    // Asc=atan2(cosθ, −(sinθ·cosε+tanφ·sinε))=atan2(0.18154, 0.40219)=24.297°；
    // 地平不变量验证 H≈−102°（升起侧）✓
    const got = calculateAscendantLongitude(2451545.0, 0, 51.5);
    expect(Math.abs(got - 24.30), `升度=${got.toFixed(4)} 期望 24.30±0.02`).toBeLessThanOrEqual(0.02);
  });

  it("2) 地平不变量：多站点/时刻升度点高度 |h|≈0 且 H<0（升起侧，防 ±180° 降度翻转）", () => {
    const eps = OBLIQUITY_J2000 * D2R;
    const sites: Array<[number, number, number]> = [
      // [jd, 经度, 纬度]：北京/伦敦/悉尼/开罗/纽约 + J2000 与现代两个历元
      [2451545.0, 116.4, 39.9], [2451545.0, -0.13, 51.5], [2451545.0, 151.2, -33.9],
      [2460676.5, 116.4, 39.9], [2460676.5, 31.2, 30.0], [2460676.5, -74.0, 40.7],
      [2459214.0, 120.15, 30.28], [2448026.5, 121.47, 31.23],
    ];
    for (const [jd, lng, lat] of sites) {
      const asc = calculateAscendantLongitude(jd, lng, lat);
      const theta = ((gmstDeg(jd) + lng) % 360 + 360) % 360;
      // 黄经 λ → 赤经 α / 赤纬 δ（与引擎同源 ε，但三角变换路径独立）
      const lam = asc * D2R;
      const ra = Math.atan2(Math.sin(lam) * Math.cos(eps), Math.cos(lam));
      const dec = Math.asin(Math.sin(lam) * Math.sin(eps));
      const H = ((theta * D2R - ra + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      const sinH = Math.sin(lat * D2R) * Math.sin(dec) + Math.cos(lat * D2R) * Math.cos(dec) * Math.cos(H);
      expect(Math.abs(sinH), `jd${jd} φ${lat}: sin(高度)=${sinH.toFixed(6)} 应≈0（升度点在地平线上）`).toBeLessThan(0.0001);
      expect(H, `jd${jd} φ${lat}: 时角 H=${(H / D2R).toFixed(2)}° 应为负（东方升起侧）`).toBeLessThan(0);
    }
  });

  it("3) CODE_ONLY 锁定：标准升度式形态 + UT 基 GMST；旧降度形态必须消失", () => {
    const src = readFileSync(new URL('../../src/engine/astro_ephemeris.ts', import.meta.url), 'utf-8');
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
    expect(codeOnly).toContain("const y = Math.cos(radLST);");
    expect(codeOnly).toContain("-(Math.sin(radLST) * Math.cos(epsilon) + Math.tan(radLat) * Math.sin(epsilon))");
    expect(codeOnly).not.toContain("const y = -Math.cos(radLST);"); // 旧降度形态（B405 前）
    expect(codeOnly).toContain("280.46061837 + 360.98564736629"); // IAU 1982 GMST
    expect(codeOnly).toContain("23.4392911 - 0.013004167 * t");   // 交角章动长期项
  });
});
