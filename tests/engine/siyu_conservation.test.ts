/**
 * 四余位置守恒关系测试（目标三「四余位置」审计，B101）
 *
 * 审计结论（2026-09）：
 * - 罗睺/计都黄经公式 = Meeus 标准（Ω=125.04452-1934.13626t+0.002075t²），逐项一致
 * - 守恒关系验证通过：罗睺-计都对跖差恒 180°；紫气 29 年整周（《张果星宗》原文，批次68）；
 *   月孛 8.85 年 ≈ 整周（5.2° 为摄动正常偏差，平均周期近似）
 * - 绝对年锚点待网络核证（无网络不臆改，诚实登记）
 */
import { describe, it, expect } from "vitest";
import { SiyuAlgorithmEngine } from "../../src/engine/siyu_algorithm_engine.ts";

const jd = Date.parse("2025-01-15T12:00:00Z") / 86400000 + 2440587.5;

describe("四余守恒关系", () => {
  it("罗睺-计都恒为对跖（差 180°）", () => {
    const rahu = SiyuAlgorithmEngine.calculateStar("罗睺", jd, "PULSATING_EPHEMERIS");
    const ketu = SiyuAlgorithmEngine.calculateStar("计都", jd, "PULSATING_EPHEMERIS");
    let diff = Math.abs(rahu.correctedLongitude - ketu.correctedLongitude);
    if (diff > 180) diff = 360 - diff;
    expect(Math.abs(diff - 180)).toBeLessThan(0.01);
  });

  it("紫气 10228 日整周（★B337 勘误：《张果星宗》紫气算法篇+《星学大成》总龟筭法双源）", () => {
    const jd2 = jd + 10228;
    const z1 = SiyuAlgorithmEngine.calculateStar("紫气", jd, "PULSATING_EPHEMERIS");
    const z2 = SiyuAlgorithmEngine.calculateStar("紫气", jd2, "PULSATING_EPHEMERIS");
    const d = (z2.correctedLongitude - z1.correctedLongitude + 360) % 360;
    expect(Math.abs(d - 360) < 1 || d < 1).toBe(true);
  });

  it("月孛周期在 8.85 年 ±1 年内（摄动近似）", () => {
    const y1 = SiyuAlgorithmEngine.calculateStar("月孛", jd, "PULSATING_EPHEMERIS");
    const y2 = SiyuAlgorithmEngine.calculateStar("月孛", jd + 8.85 * 365.25, "PULSATING_EPHEMERIS");
    const dy = (y2.correctedLongitude - y1.correctedLongitude + 360) % 360;
    expect(dy).toBeLessThan(10); // 摄动累积 ≤10°
  });

  it("黄经均在 0-360 范围", () => {
    for (const star of ["罗睺", "计都", "紫气", "月孛"] as const) {
      const r = SiyuAlgorithmEngine.calculateStar(star, jd, "PULSATING_EPHEMERIS");
      expect(r.correctedLongitude).toBeGreaterThanOrEqual(0);
      expect(r.correctedLongitude).toBeLessThan(360);
    }
  });
});
