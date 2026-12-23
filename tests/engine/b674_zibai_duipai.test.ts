/**
 * B674 守门：紫白法对拍锁——年/月紫白锚点保留锁 + 日/时紫白臆造公式移除锁
 * （真 bug 33：日「(干序+1)%9」时「干序+支序」均无锚臆造）
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getYearZiBai, getMonthZiBai, zibaiMethod } from "../../src/engine/date_selection/zibai";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

function ctxOf(): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "亥" as any, facing: "巳" as any, eventType: "开业",
    yearRange: [2026, 2026], monthRange: [1, 12],
  };
}

describe("B674 紫白法对拍锁", () => {
  it("年紫白锚点：1864一白/1924四绿/1984七赤/2024三碧（甲子一白逆行）", () => {
    expect(getYearZiBai(1864)).toBe(0); // 一白 index 0
    expect(getYearZiBai(1924)).toBe(3); // 四绿
    expect(getYearZiBai(1984)).toBe(6); // 七赤
    expect(getYearZiBai(2024)).toBe(2); // 三碧
  });

  it("月紫白锚点：辰戌丑未正月五黄/逆数二月四绿", () => {
    expect(getMonthZiBai(2024, 1)).toBe(4); // 甲辰年辰支→正月五黄 index 4
    expect(getMonthZiBai(2024, 1)).toBe(4); // 五黄 index 4
    expect(getMonthZiBai(2024, 2)).toBe(3); // 二月四绿（逆）
  });

  it("静态锁：臆造公式仍已移除+B681 三锚段/日支三元组已重建实装", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/zibai.ts", import.meta.url), "utf8");
    expect(src).not.toMatch(/dayStemIdx \+ 1/);
    expect(src).not.toMatch(/getHourStar/);
    // B681 合法重锚：重建完成后旧「真bug33待重建」注记替换为实装注记
    expect(src).toContain("B681 日白三锚段实装");
    expect(src).toContain("B681 时白日支三元组实装");
    expect(src).toContain("三锚段");
    expect(src).toContain("日支三元组");
  });

  it("运行时：年月评分有界（日紫白 B681 已重建，仅验证评分有界）", () => {
    for (let m = 1; m <= 12; m++) {
      const c = zibaiMethod.score(ctxOf(), 2026, m, 15);
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(100);
    }
  });
});
