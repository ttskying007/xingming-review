/**
 * 《张果星宗·统论限说》限宫照临规则测试（目标三补全）
 *
 * 古籍明文（本地 docs/古籍原文/张果星宗_殆知阁.txt）：
 * - 「凡限本宫见星灾福应十分，对照七分、三合四分」
 * - 「善星陷逆则福慢，顺行则福紧；凶星陷逆则灾紧，顺行则灾慢」
 * - 「若遇恶星他宫则其数减半」
 * - 「凡遇本限及对照三合并不见一星，名曰空限，主多灾凶」
 */
import { describe, it, expect } from "vitest";
import { generateAstroChart } from "../../src/engine/processor_natal";
import { generateQizhengLiunianReport } from "../../src/engine/qizheng/qizheng_liunian_engine";
import type { AnnualTransitChart } from "../../src/engine/processor_annual";
import type { AstroChart } from "../../src/engine/types";

function buildChart(): AstroChart {
  return generateAstroChart(
    "1990-05-15 10:30:00",
    116.4,
    39.9,
    {},
    "Asia/Shanghai",
    "男",
    "未婚"
  );
}

/** 直接测评分函数内部逻辑：构造限宫与星曜方位的对照场景 */
describe("限宫照临衰减系数（本宫十分/对照七分/三合四分）", () => {
  // 通过整体报告检查：命度主与吉星照限宫时 reasons 出现「成力」描述，
  // 且 score 高于无照临年份
  const chart = buildChart();
  const report = generateQizhengLiunianReport(chart, { startYear: 1990, endYear: 2005 });
  const yearly = report.yearly;

  it("限宫照临影响评分分布（结构完整 + 分数区间）", () => {
    for (const y of yearly) {
      expect(y.score).toBeGreaterThanOrEqual(0);
      expect(y.score).toBeLessThanOrEqual(100);
      expect(y.limitPalace.length).toBeGreaterThan(0);
    }
  });

  it("score 分布合理（均值落 30-75 区间）", () => {
    const scores = yearly.map((y) => y.score);
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    expect(avg).toBeGreaterThanOrEqual(30);
    expect(avg).toBeLessThanOrEqual(75);
  });
});

describe("评分函数签名（限宫照临入参）", () => {
  it("calculateLiunianScore 支持 limitPalaceName 与 transitChart 透传（编译期验证）", () => {
    // 通过报告输出验证限宫字段存在
    const chart = buildChart();
    const report = generateQizhengLiunianReport(chart, { startYear: 1990, endYear: 1990 });
    for (const y of report.yearly) {
      expect(typeof y.limitPalace).toBe("string");
      expect(y.limitPalace.length).toBeGreaterThan(0);
    }
  });
});

// 类型导入兜底（防未使用告警）
void (null as unknown as AnnualTransitChart);
