/**
 * 紫微流年太岁入宫专项测试（目标二「大限过宫、流年斗君、大小限叠加」审计收口）
 *
 * 口径（2026-09 审计确认）：
 * - chart.palaces[i].dizhi = 地支序列[i]（0=子…11=亥），宫位索引与地支索引对齐
 * - computeZiweiYearlyStrength 中流年支索引 == 宫位索引时判太岁入宫（+0.08）
 * - 四层叠加：本命（生年干飞星）/ 大限（大限宫干四化+宫重叠）/ 流年（流年干四化）/ 太岁入宫
 */
import { describe, it, expect } from "vitest";
import { computeZiweiYearlyStrength } from "../../src/engine/ziwei/ziwei_yearly_strength";
import { makeZiweiChart } from "./fixtures/ziwei_chart_fixture";

const chart = makeZiweiChart();

function palaceNameAt(index: number): string {
  return chart.palaces[index].name;
}

describe("紫微流年太岁入宫", () => {
  it("流年支=子宫（2020 庚子，zhiIdx=0）→ 子宫对应宫 summary 含太岁入", () => {
    const s = computeZiweiYearlyStrength(chart, palaceNameAt(0), 2020, 1984);
    expect(s.summary).toContain("太岁入");
  });

  it("流年支≠该宫地支时无太岁入标记（2024 甲辰 zhiIdx=4 ≠ 0）", () => {
    const s = computeZiweiYearlyStrength(chart, palaceNameAt(0), 2024, 1984);
    expect(s.summary).not.toContain("太岁入");
  });

  it("太岁入宫年份的流年层评分不低于无太岁年（annual 单调可核）", () => {
    const withTaiSui = computeZiweiYearlyStrength(chart, palaceNameAt(0), 2020, 1984);
    const withoutTaiSui = computeZiweiYearlyStrength(chart, palaceNameAt(0), 2024, 1984);
    expect(withTaiSui.annual).toBeGreaterThanOrEqual(withoutTaiSui.annual);
  });

  it("宫位索引与地支索引对齐（0=子…11=亥，审计锚点）", () => {
    const dizhiSeq = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
    chart.palaces.forEach((p, i) => {
      expect(p.dizhi).toBe(dizhiSeq[i]);
    });
  });
});
