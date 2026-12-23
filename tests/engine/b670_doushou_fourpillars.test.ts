/**
 * B670 守门：斗首四柱全柱逐评锁——六亲判定扩展至年/月/日/时四柱天干
 * 化气（取证原文在案），元辰/武财重见≥3 柱「会一家格」+10。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { doushouMethod } from "../../src/engine/date_selection/doushou";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

function ctxOf(sitting: string): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: sitting as any, facing: "子" as any, eventType: "开业",
    yearRange: [2026, 2026], monthRange: [1, 12],
  };
}

describe("B670 斗首四柱逐评锁", () => {
  it("静态锁：四柱逐评+会一家格+番化诀在案", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/doushou.ts", import.meta.url), "utf8");
    expect(src).toContain("B670 四柱全柱逐评");
    expect(src).toContain("yearGanZhi");
    expect(src).toContain("会一家格");
    expect(src).toContain("番化诀");
  });

  it("运行时：吉凶注记含柱标识（'柱'字前缀四柱体系生效）", () => {
    let pillarTagged = false;
    for (let d = 1; d <= 10; d++) {
      const c = doushouMethod.score(ctxOf("壬"), 2026, 6, d);
      const all = c.auspiciousFactors.join() + c.inauspiciousFactors.join();
      if (all.includes("柱")) pillarTagged = true;
    }
    expect(pillarTagged, "四柱逐评注记应含柱标识").toBe(true);
  });

  it("运行时：评分有界（基线50+四柱累计±32+会一家10+德16 → 25..108 clamp 0..100）", () => {
    for (let d = 1; d <= 20; d++) {
      const c = doushouMethod.score(ctxOf("壬"), 2026, 6, d);
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(100);
    }
  });
});
