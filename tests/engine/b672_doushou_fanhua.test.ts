/**
 * B672 守门：番化诀实装锁——关系级番化映射（元→元/武→贪/贪→破/破→廉/廉→武）
 * 与五行级番化表推演等价（B672 自洽验证：山头土例全五行复核），注记层不叠加计分。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FANHUA_MAP, doushouMethod } from "../../src/engine/date_selection/doushou";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

function ctxOf(sitting: string): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: sitting as any, facing: "子" as any, eventType: "开业",
    yearRange: [2026, 2026], monthRange: [1, 12],
  };
}

describe("B672 番化诀锁", () => {
  it("FANHUA_MAP 对拍取证原文五关系映射", () => {
    expect(FANHUA_MAP).toEqual({
      元辰: "元辰", 武财: "贪官", 贪官: "破军", 破军: "廉贞", 廉贞: "武财",
    });
  });

  it("静态锁：注记层接线在案（不叠加计分——五分支各含番化注记）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/doushou.ts", import.meta.url), "utf8");
    expect(src).toContain("B672 番化诀");
    expect(src).toContain("番化为${FANHUA_MAP['元辰']}");
    expect(src).toContain("番化为${FANHUA_MAP['武财']}");
    expect(src).toContain("番化为${FANHUA_MAP['贪官']}");
    expect(src).toContain("番化为${FANHUA_MAP['破军']}");
    expect(src).toContain("番化为${FANHUA_MAP['廉贞']}");
    expect(src, "原文「廉贞化武休重见」逐字锚").toContain("廉贞化武休重见");
  });

  it("运行时：番化注记只增文字不增分——与 B670 计分口径一致（20日评分有界）", () => {
    for (let d = 1; d <= 20; d++) {
      const c = doushouMethod.score(ctxOf("壬"), 2026, 6, d);
      expect(c.score).toBeGreaterThanOrEqual(0);
      expect(c.score).toBeLessThanOrEqual(100);
      const all = c.auspiciousFactors.join() + c.inauspiciousFactors.join();
      if (all.includes("武财")) expect(all).toContain("番化为贪官");
    }
  });
});
