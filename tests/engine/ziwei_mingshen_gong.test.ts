/**
 * 紫微命宫/身宫起法审计测试（B118 深度文献审计）
 *
 * 起法（ziwei_engine.ts 注释口径，通行古籍口诀）：
 * - 命宫：从寅宫(2)起正月顺数到生月；从生月所在宫起子时逆数到生时
 *   （「寅宫起正月逆数至生时」）→ mingGong = monthPos - hourIdx
 * - 身宫：从寅宫起正月顺数到生月；从生月所在宫起子时顺数到生时
 *   → shenGong = monthPos + hourIdx
 *
 * 审计结论（2026-09）：
 * - 内部自洽（寅起正月、方向明确）；命逆身顺为通行主流口径
 * - 「命身同逆」为部分版本异文（网络源本轮不可得），登记待网络核证不臆改
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine.ts";

function chartOf(month: number, hour: number) {
  return calculateZiweiChart({
    lunarYear: 1984, lunarMonth: month, lunarDay: 1, hour,
    yearGan: "甲", yearZhi: "子", gender: "male", ziweiMode: "sanhe",
  });
}

describe("命宫/身宫起法（寅起正月）", () => {
  it("正月子时（month=1, hour=0）→ 命宫=寅(2)、身宫=寅(2)", () => {
    const c = chartOf(1, 0);
    expect(c.mingGong).toBe(2); // 寅
    expect(c.shenGong).toBe(2);
  });

  it("三月子时（month=3）→ 命宫=辰(4)、身宫=辰(4)（寅起顺二月至辰）", () => {
    const c = chartOf(3, 0);
    expect(c.mingGong).toBe(4); // 辰
    expect(c.shenGong).toBe(4);
  });

  it("正月午时（hour=6）→ 命宫=申(8)逆数、身宫=申(8)顺数（寅-6 与 寅+6 同点）", () => {
    const c = chartOf(1, 6);
    expect(c.mingGong).toBe(8); // 申
    expect(c.shenGong).toBe(8);
  });

  it("命身方向差异验证：二月寅时 → 命宫=丑(1)逆、身宫=卯(3)顺", () => {
    // month=2 → monthPos=卯(3)；hour=2(寅时)
    // ming = 3-2=1(丑)；shen = 3+2=5(巳)
    const c = chartOf(2, 2);
    expect(c.mingGong).toBe(1); // 丑（逆数）
    expect(c.shenGong).toBe(5); // 巳（顺数）
  });
});

describe("源码注释口径（可溯源）", () => {
  it("ziwei_engine 含寅宫起正月/命逆身顺注释", () => {
    const fs = require("node:fs");
    const src = fs.readFileSync("src/engine/ziwei/ziwei_engine.ts", "utf-8");
    expect(src).toContain("从寅宫(2)起正月");
    expect(src).toContain("逆数到生时");
    expect(src).toContain("顺数到生时");
  });
});
