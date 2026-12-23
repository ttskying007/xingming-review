/**
 * B399 四余摄动重锚溯源锁定
 *
 * 修复内容（siyu_algorithm_engine.ts）：
 * 1. 罗睺（真交点）摄动 → Meeus Ch.47 eq 47.7 五项（pymeeus Moon.py 转写双源）；
 *    旧 10 项无据混杂（自变量错乱 2D/2F、5 项无出处、缺 2 项）已删除。
 *    黄金锚：Meeus 书内例 1913-05-27 → 0.8763°；外部锚：JPL HORIZONS 月亮密切
 *    Ω=123.958055°（J2000 TDB，REF_PLANE=ECLIPTIC）。
 * 2. 平根数 D/M/M′/F/Ω 升级 Meeus 完整多项式。
 * 3. 月孛 4 项无据摄动删除 → corrected = mean 平远地点（《张果星宗》月孛算法篇
 *    纯平推 + SE_MEAN_APOG 口径）。
 * 4. 紫气 0.245·sin(50+13000t) 无据项删除 → corrected = mean（B337 双源平推）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SiyuAlgorithmEngine } from "../../src/engine/siyu_algorithm_engine";

const SRC = readFileSync(resolve(__dirname, "../../src/engine/siyu_algorithm_engine.ts"), "utf-8");
/** 剥离注释后的可执行代码体：头注保留旧值审计留痕，「旧无据系数消失」只对代码体断言 */
const CODE_ONLY = SRC.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
const J2000 = 2451545.0;
const rad = (d: number) => (d * Math.PI) / 180;

/** 测试内独立实现的 Meeus Ch.47 真交点（与引擎代码路径分离） */
function meeusTrueNode(jd: number): number {
  const t = (jd - J2000) / 36525.0;
  const D = (297.8501921 + (445267.1114034 + (-0.0018819 + (1 / 545868 - t / 113065000) * t) * t) * t) % 360;
  const Ms = (357.5291092 + (35999.0502909 + (-0.0001536 + t / 24490000) * t) * t) % 360;
  const Mp = (134.9633964 + (477198.8675055 + (0.0087414 + (1 / 69699 - t / 14712000) * t) * t) * t) % 360;
  const F = (93.2720950 + (483202.0175233 + (-0.0036539 + (-1 / 3526000 + t / 863310000) * t) * t) * t) % 360;
  const Om = (125.0445479 + (-1934.1362891 + (0.0020754 + (1 / 467441 - t / 60616000) * t) * t) * t) % 360;
  const corr =
    -1.4979 * Math.sin(rad(2 * (D - F))) - 0.15 * Math.sin(rad(Ms)) -
    0.1226 * Math.sin(rad(2 * D)) + 0.1176 * Math.sin(rad(2 * F)) -
    0.0801 * Math.sin(rad(2 * (Mp - F)));
  return ((Om + corr) % 360 + 360) % 360;
}

/** Meeus 平近地点（Ch.47）→ 平远地点 = +180 */
function meeusMeanApogee(jd: number): number {
  const t = (jd - J2000) / 36525.0;
  const peri = (83.3532465 + (4069.0137287 + (-0.01032 + (-1 / 80053 + t / 18999000) * t) * t) * t) % 360;
  return ((peri + 180) % 360 + 360) % 360;
}

describe("B399 罗睺真交点 Meeus 47.7 重锚", () => {
  it("黄金锚：1913-05-27 真交点 = 0.8763°（Meeus 书内例 / pymeeus doctest）", () => {
    const r = SiyuAlgorithmEngine.calculateStar("罗睺", 2419914.5, "GEOCENTRIC_CORRECTED");
    expect(Math.abs(r.correctedLongitude - 0.8763)).toBeLessThanOrEqual(0.05);
  });

  it("外部锚：J2000 TDB HORIZONS 月亮密切 Ω=123.958°（UT 00:00 差半天 ±0.1 容差）", () => {
    const r = SiyuAlgorithmEngine.calculateStar("罗睺", 2451545.0, "GEOCENTRIC_CORRECTED");
    expect(Math.abs(r.correctedLongitude - 123.958055)).toBeLessThanOrEqual(0.1);
  });

  it("多点采样：引擎 GEOCENTRIC_CORRECTED 与 Meeus eq 47.7 独立实现一致 ≤0.01°", () => {
    const jds = [2419914.5, 2447926.5, 2451545.0, 2455348.5, 2460310.5, 2396758.5, 2469807.5];
    for (const jd of jds) {
      const r = SiyuAlgorithmEngine.calculateStar("罗睺", jd, "GEOCENTRIC_CORRECTED");
      const expectLon = meeusTrueNode(jd);
      let d = r.correctedLongitude - expectLon;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      expect(Math.abs(d), `jd=${jd}`).toBeLessThanOrEqual(0.01);
    }
  });

  it("计都对跖守恒在摄动分支下保持（corr = rahu + 180）", () => {
    for (const jd of [2419914.5, 2451545.0, 2460310.5]) {
      const rahu = SiyuAlgorithmEngine.calculateStar("罗睺", jd, "GEOCENTRIC_CORRECTED");
      const ketu = SiyuAlgorithmEngine.calculateStar("计都", jd, "GEOCENTRIC_CORRECTED");
      // 对跖差即 180°：断言偏离 180° 的量（toFixed(2) 舍入差 ≤0.01）
      const d = (ketu.correctedLongitude - rahu.correctedLongitude + 360) % 360;
      expect(Math.abs(d - 180), `jd=${jd}`).toBeLessThanOrEqual(0.02);
    }
  });

  it("溯源锁定：eq 47.7 五项系数在代码体中，旧无据项消失（头注留痕不计）", () => {
    // 新五项锚定（代码体）
    expect(CODE_ONLY).toContain("-1.4979 * Math.sin(2 * (D - F))");
    expect(CODE_ONLY).toContain("0.15 * Math.sin(Ms)");
    expect(CODE_ONLY).toContain("0.1226 * Math.sin(2 * D)");
    expect(CODE_ONLY).toContain("0.1176 * Math.sin(2 * F)");
    expect(CODE_ONLY).toContain("0.0801 * Math.sin(2 * (M - F))");
    // 旧无据混杂项必须消失（B399 审计：查无出处；断言针对代码体，头注审计留痕除外）
    for (const bad of [
      "0.1246", "0.1228", "0.0701", "0.0515", "0.0345", "0.0242",
      "0.0165", "0.0145",
    ]) {
      expect(CODE_ONLY, `旧无据系数 ${bad} 应已删除`).not.toContain(bad);
    }
    // 旧错乱首项形态（sin(2D) 直接乘 1.4979）不应存在于代码体
    expect(CODE_ONLY).not.toContain("-1.4979 * Math.sin(2 * D)");
    // 平根数完整多项式锚定（Meeus/pymeeus，代码体）
    expect(CODE_ONLY).toContain("125.0445479");
    expect(CODE_ONLY).toContain("1934.1362891");
    expect(CODE_ONLY).toContain("445267.1114034");
    // 溯源头注在（全文）
    expect(SRC).toContain("pymeeus");
    expect(SRC).toContain("47.7");
  });
});

describe("B399 月孛平远地点重锚", () => {
  it("corrected = mean（无据 4 项摄动已删除，全区间恒等）", () => {
    for (const jd of [2396758.5, 2433412.5, 2451545.0, 2460310.5, 2469807.5]) {
      const mean = SiyuAlgorithmEngine.calculateStar("月孛", jd, "CONSTANT_DRIVE");
      const corr = SiyuAlgorithmEngine.calculateStar("月孛", jd, "GEOCENTRIC_CORRECTED");
      expect(Math.abs(corr.correctedLongitude - mean.correctedLongitude), `jd=${jd}`).toBeLessThanOrEqual(0.02);
    }
  });

  it("多点采样：与 Meeus 平近地点+180 独立实现一致 ≤0.01°", () => {
    for (const jd of [2433412.5, 2451545.0, 2460310.5]) {
      const r = SiyuAlgorithmEngine.calculateStar("月孛", jd, "GEOCENTRIC_CORRECTED");
      const expectLon = meeusMeanApogee(jd);
      let d = r.correctedLongitude - expectLon;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      expect(Math.abs(d), `jd=${jd}`).toBeLessThanOrEqual(0.01);
    }
  });

  it("溯源锁定：旧无据摄动系数消失（代码体）、古籍平推头注在", () => {
    for (const bad of ["3.1251", "0.4201", "0.2105", "0.1254"]) {
      expect(CODE_ONLY, `旧无据月孛系数 ${bad} 应已删除`).not.toContain(bad);
    }
    expect(SRC).toContain("月孛算法");
    expect(SRC).toContain("SE_MEAN_APOG");
  });
});

describe("B399 紫气无据项清除", () => {
  it("corrected = mean（0.245 无据项已删除）", () => {
    for (const jd of [2451545.0, 2451545.0 + 5114, 2451545.0 + 10228, 2469807.5]) {
      const mean = SiyuAlgorithmEngine.calculateStar("紫气", jd, "CONSTANT_DRIVE");
      const corr = SiyuAlgorithmEngine.calculateStar("紫气", jd, "GEOCENTRIC_CORRECTED");
      expect(corr.correctedLongitude, `jd=${jd}`).toBe(mean.correctedLongitude);
    }
  });

  it("溯源锁定：0.245/13000 无据项消失（代码体）、10228 日周期头注保留", () => {
    expect(CODE_ONLY).not.toContain("0.245");
    expect(CODE_ONLY).not.toContain("13000");
    expect(SRC).toContain("10228");
  });
});
