import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";
// 验证 index.ts 导出的增强版大限报告函数
import { generateEnhancedDayunReports } from "../../src/engine/ziwei/index.ts";
import { runZiwei } from "../../src/engine/runners/ziwei_runner.ts";
import type { SystemVersionConfig } from "../../src/engine/types.ts";

// 最小合法系统版本配置（参照 five_cases_e2e_verification.test.ts DEFAULT_CONFIG）
const config: SystemVersionConfig = {
  sourceEdition: 'XMSY_V1_GUJI',
  siyuAlgorithm: 'GEOCENTRIC_CORRECTED',
  mansionSystem: 'CLASSICAL_LIMIT',
  dayNightPrecision: false,
};

describe("T5 紫微增强大限报告接线", () => {
  it("index 导出 generateEnhancedDayunReports，且每步含 liunianDetails", () => {
    const chart = calculateZiweiChart({
      lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6,
      yearGan: "庚", yearZhi: "午", gender: "male",
    } as any);
    const reports = generateEnhancedDayunReports(chart);
    expect(reports.length).toBeGreaterThan(0);
    for (const r of reports) {
      expect(r.liunianDetails.length).toBeGreaterThan(0);
    }
  });

  it("runner 接线增强版大限报告（含 patternEvaluation/palaceStarChanges）", () => {
    const result = runZiwei(
      new Date(1990, 5, 15, 6),
      undefined,
      config,
      'male',
      { year: 1990, month: 6, day: 15 },
    );
    const report = result.ziweiDayunReports?.[0];
    expect(report?.liunianDetails.length).toBeGreaterThan(0);
    expect(Array.isArray(report?.patternEvaluation)).toBe(true);
    expect(Array.isArray(report?.palaceStarChanges)).toBe(true);
  });
});
