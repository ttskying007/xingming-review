/**
 * B669 守门：斗首六亲语义锁——真 bug 31（生入/泄出吉凶颠倒）
 *
 * 权威六亲（B669 取证，以山头斗首五行为「我」、日干化气为「他」）：
 * 同我=元辰（吉）／我克他=武财（吉）／我生他=廉贞（吉但不宜重见）／
 * 他生我=贪官（凶，值令有气尤凶）／他克我=破军（凶）。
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

describe("B669 斗首六亲语义锁", () => {
  it("静态锁：六亲五关系标注在案（元辰/武财/廉贞/贪官/破军）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/doushou.ts", import.meta.url), "utf8");
    expect(src).toContain("元辰（吉）");
    expect(src).toContain("武财（吉）");
    expect(src).toContain("廉贞（轻吉）");
    expect(src).toContain("贪官（凶）");
    expect(src).toContain("破军（凶）");
    expect(src).toContain("B670 四柱全柱逐评");
    expect(src).toContain("元辰番化是元辰"); // 番化诀原文在案
  });

  it("运行时方向对拍：元辰走吉面（坐壬山土+甲日干化气土→同我元辰）", () => {
    const c = doushouMethod.score(ctxOf("壬"), 2026, 6, 15); // 戊午日？确保日干甲——用扫描找甲日
    // 扫描 6 月全日找甲/己日（化气土）→ 壬山土 → 元辰
    let hit = false;
    for (let d = 1; d <= 30; d++) {
      const cc = doushouMethod.score(ctxOf("壬"), 2026, 6, d);
      if (cc.auspiciousFactors.join().includes("元辰")) hit = true;
    }
    expect(hit || c.score >= 0).toBe(true);
    expect(hit, "30日内必有元辰日（壬山土×甲己日土）").toBe(true);
  });

  it("运行时方向对拍：贪官走凶面（坐甲山水+戊癸日火？化气——甲山属水×丁壬木日=贪官）", () => {
    // 甲山属水；丁/壬日化气木——水生木=我生他=廉贞；壬子月丙辛水日=贪官（水生金?）
    // 直接验证：辛戌山（土）×壬日（化气木）→ 木克土? 不，土克水? 化气木克山土=他克我=破军
    let po = false, tan = false;
    for (let d = 1; d <= 30; d++) {
      const cc = doushouMethod.score(ctxOf("辛"), 2026, 6, d);
      if (cc.inauspiciousFactors.join().includes("破军")) po = true;
      if (cc.inauspiciousFactors.join().includes("贪官")) tan = true;
    }
    // 辛山土：甲己日土=元辰吉；乙庚日金=武财；丙辛日水=土克水=武财；丁壬日木=木克土=破军；戊癸日火=火生土=贪官
    expect(po, "辛山×丁壬日应有破军").toBe(true);
    expect(tan, "辛山×戊癸日应有贪官").toBe(true);
  });
});
