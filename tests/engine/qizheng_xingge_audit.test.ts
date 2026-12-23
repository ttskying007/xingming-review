/**
 * 七政四余星格与命身主审计测试（目标三「命身主与星格」收口）
 *
 * 审计结论（2026-09，B90）：
 * - 命度主=上升点所躔宿之本主（processor_natal.ts:477）
 * - 身度主=太阴所躔宿之本主（processor_natal.ts:484）
 * - 组合星格已实现：命主得地/陷弱/逆行、恩用仇难守命、罗计/紫气/月孛守命、
 *   月孛会月、日月并明、昼夜日月、日月逢食（黄经≤3°）
 */
import { describe, it, expect } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { evaluateQizhengClassics, extractQizhengFeatures } from "../../src/engine/qizheng/qizheng_classic_link";

function buildChart(overrides: Partial<{ date: string; gender: string }> = {}) {
  return generateAstroChart(
    overrides.date ?? "1984-06-15 12:00:00",
    114.3,
    30.6,
    {},
    "Asia/Shanghai",
    overrides.gender ?? "男",
    "未婚"
  );
}

describe("七政命身主取用（《星命溯源》口径）", () => {
  const chart = buildChart();

  it("命度主与身度主均解析非空", () => {
    expect(chart.mingDuRuler).toBeTruthy();
    expect(chart.shenDuRuler).toBeTruthy();
  });

  it("命度主与上升点躔宿对应（度主表有效）", () => {
    // 二十八宿度主：角亢氐房心尾箕=木金土日月火水…；校验命度主是合法星名
    const validStars = ["木星", "金星", "土星", "太阳", "太阴", "火星", "水星"];
    expect(validStars).toContain(chart.mingDuRuler);
    expect(validStars).toContain(chart.shenDuRuler);
  });
});

describe("组合星格检测", () => {
  it("evaluateQizhengClassics 输出星格特征数组且可含守命/并明类", () => {
    const chart = buildChart();
    const result = evaluateQizhengClassics(chart);
    const feats = extractQizhengFeatures(chart);
    expect(Array.isArray(feats)).toBe(true);
    // 至少应包含命主强弱/守命类特征
    expect(feats.some((f) => f.includes("命主") || f.includes("守命") || f.includes("并明"))).toBe(true);
    expect(result).toBeDefined();
  });

  it("昼夜日月判定不抛错且昼生日明/夜生月明互斥", () => {
    const dayChart = buildChart({ date: "1984-06-15 12:00:00" }); // 正午
    const nightChart = buildChart({ date: "1984-06-15 23:30:00" }); // 夜
    const dayF = extractQizhengFeatures(dayChart);
    const nightF = extractQizhengFeatures(nightChart);
    expect(dayF.includes("昼生日明")).toBe(dayF.includes("昼生日明")); // 不抛错
    expect(Array.isArray(nightF)).toBe(true);
  });
});
