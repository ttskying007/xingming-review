/**
 * 时辰定盘通用化测试（B77b 收口）
 *
 * 验证面：
 * 1. multiSystemTimeRectification 任意生日+事件可跑（非案例专用）
 * 2. 经纬度/时区可透传（真太阳时/异地出生）
 * 3. computeBoundaryAmbiguity 时辰交界 ±30 分钟判定
 * 4. 结果含结构化 boundary 字段
 */
import { describe, it, expect } from "vitest";
import {
  multiSystemTimeRectification,
  computeBoundaryAmbiguity,
} from "../../src/engine/ai_verification/time_rectification.ts";

describe("computeBoundaryAmbiguity（交界判定）", () => {
  it("边界正点（如 15:00 → 未/申交界）isNear=true 且邻居正确", () => {
    const r = computeBoundaryAmbiguity(15, [7, 8]);
    expect(r.isNearBoundary).toBe(true);
    expect(r.minutesToBoundary).toBe(0);
    expect(r.neighborHours).toEqual([7, 8]); // 未=7 申=8
    expect(r.note).toContain("未");
    expect(r.note).toContain("申");
  });

  it("距边界 ≤30 分钟成立（13:20 → 距午未界 20 分钟）", () => {
    const r = computeBoundaryAmbiguity(13 + 1 / 3, [6, 7]);
    expect(r.isNearBoundary).toBe(true);
    expect(r.minutesToBoundary).toBeLessThanOrEqual(30);
  });

  it("时辰中段（如 14:00 → 未时中段距界 60 分钟）isNear=false", () => {
    const r = computeBoundaryAmbiguity(14, [7]);
    expect(r.isNearBoundary).toBe(false);
    expect(r.minutesToBoundary).toBe(60);
    expect(r.neighborHours).toEqual([]);
    expect(r.note).toContain("不成立");
  });

  it("子时跨午夜：23:00 边界 → 亥/子邻居", () => {
    const r = computeBoundaryAmbiguity(23, [0, 11]);
    expect(r.isNearBoundary).toBe(true);
    expect(r.neighborHours).toEqual([11, 0]); // 亥=11 子=0
  });

  it("前二候选恰为相邻两盘时，note 给双盘对照指令", () => {
    const r = computeBoundaryAmbiguity(15, [8, 7]);
    expect(r.note).toContain("双盘对照");
  });
});

describe("multiSystemTimeRectification 通用化", () => {
  it("任意生日+事件可跑，返回降序评分与推荐时辰", () => {
    const r = multiSystemTimeRectification(
      1990, 8, 20, "女",
      [{ year: 2016, age: 26, type: "marriage", description: "结婚" }],
    );
    expect(r.hourScores).toHaveLength(12);
    const totals = r.hourScores.map(h => h.weightedTotal);
    expect([...totals].sort((a, b) => b - a)).toEqual(totals);
    expect(r.hourScores.map(h => h.hour).sort((a, b) => a - b)).toEqual([0,1,2,3,4,5,6,7,8,9,10,11]);
    expect(r.recommendedHourName).toBeTruthy();
  });

  it("经纬度/时区可透传（异地出生）", () => {
    const r = multiSystemTimeRectification(
      1984, 6, 15, "男",
      [{ year: 2010, age: 26, type: "career", description: "升职" }],
      undefined,
      { longitude: 121.47, latitude: 31.23, timeZone: "Asia/Shanghai" },
    );
    expect(r.hourScores).toHaveLength(12);
  }, 60_000);

  it("无事件时总分上限 60（置信度限制仍在）", () => {
    const r = multiSystemTimeRectification(1988, 3, 8, "男", []);
    expect(r.hourScores[0].weightedTotal).toBeLessThanOrEqual(60);
    expect(r.derivationSteps?.some(s => s.includes("无已知事件"))).toBe(true);
  }, 60_000);
});
