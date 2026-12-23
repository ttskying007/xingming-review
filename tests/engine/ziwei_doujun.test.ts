/**
 * 紫微流年斗君起法测试（目标二「流年斗君」审计收口）
 *
 * 《紫微斗数全书》安斗君诀：「于流年太岁宫起正月逆至本生月，又从本生月起子
 * 顺数至本生时安斗君」→ 斗君 = 流年太岁宫 - (生月-1) + 生时辰（ziwei_transit.ts:247）
 *
 * 审计结论（2026-09，B95）：公式与《全书》原文一致（逆数生月+顺数生时），
 * 本命月/时缺失时回退生月正月+子时（旧口径兼容）。
 */
import { describe, it, expect } from "vitest";
import { calcLiuyueMingGong } from "../../src/engine/ziwei/ziwei_transit.ts";
import { makeZiweiChart } from "./fixtures/ziwei_chart_fixture.ts";

describe("流年斗君起法（《紫微斗数全书》安斗君诀）", () => {
  const chart = makeZiweiChart();

  it("生月正月+子时 → 斗君=流年命宫（无偏移）", () => {
    // birthLunarMonth=1, birthHourIdx=0 → douJun = liunianMingGong
    const ming = calcLiuyueMingGong(chart as any, 5, 1, "甲");
    // 正月流月命宫 = 斗君 + 0 = 流年命宫
    expect(ming.mingGong).toBe(5);
  });

  it("生月二月+子时 → 斗君=流年命宫-1（逆数生月一宫）", () => {
    // birthLunarMonth=2 → douJun = mingGong - 1
    const withMonth2 = { ...(chart as any), birthLunarMonth: 2 };
    const ming = calcLiuyueMingGong(withMonth2, 5, 1, "甲");
    expect(ming.mingGong).toBe(4);
  });

  it("生月正月+丑时 → 斗君=流年命宫+1（顺数生时一宫）", () => {
    const withHour1 = { ...(chart as any), birthHourIdx: 1 };
    const ming = calcLiuyueMingGong(withHour1, 5, 1, "甲");
    expect(ming.mingGong).toBe(6);
  });

  it("流月 m 月命宫 = 斗君 + (m-1)（顺数流月）", () => {
    const ming3 = calcLiuyueMingGong(chart as any, 5, 3, "甲"); // 三月
    expect(ming3.mingGong).toBe(7); // 5 + (3-1)
  });

  it("生月/生时缺失回退旧口径（正月+子时）", () => {
    const stripped = { ...(chart as any), birthLunarMonth: undefined, birthHourIdx: undefined };
    const ming = calcLiuyueMingGong(stripped, 5, 1, "甲");
    expect(ming.mingGong).toBe(5);
  });
});
