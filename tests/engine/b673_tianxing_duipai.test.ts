/**
 * B673 守门：天星法对拍锁——太阳到山表逐位对拍通行中气表 + 太阴臆造移除锁
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { tianxingMethod } from "../../src/engine/date_selection/tianxing";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

function ctxOf(): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "亥" as any, facing: "巳" as any, eventType: "开业",
    yearRange: [2026, 2026], monthRange: [1, 12],
  };
}

describe("B673 天星法对拍锁", () => {
  it("太阳到山表逐位对拍通行中气表（公历月对应中气：1大寒子/2雨水亥/…/12冬至丑）", () => {
    const canon: Record<number, string> = {
      1: "子", 2: "亥", 3: "戌", 4: "酉", 5: "申", 6: "未",
      7: "午", 8: "巳", 9: "辰", 10: "卯", 11: "寅", 12: "丑",
    };
    const src = readFileSync(new URL("../../src/engine/date_selection/tianxing.ts", import.meta.url), "utf8");
    const m = src.match(/SUN_POSITION: Record<number, string> = \{([\s\S]*?)\};/);
    expect(m).toBeTruthy();
    for (const [mo, pos] of Object.entries(canon)) {
      expect(src, `${mo}月太阳`).toContain(`${mo}: '${pos}'`);
    }
  });

  it("静态锁：太阴初一十五臆造已移除+astro_ephemeris 待办注记", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/tianxing.ts", import.meta.url), "utf8");
    expect(src, "历史提及仅注记").not.toMatch(/push\(.*太阴吉日/);
    expect(src).toContain("真bug32");
    expect(src).toContain("astro_ephemeris");
  });

  it("运行时：基线有界（太阳三合+德上限内）", () => {
    for (let m = 1; m <= 12; m++) {
      const c = tianxingMethod.score(ctxOf(), 2026, m, 10);
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(100);
    }
  });
});
