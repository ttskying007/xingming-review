/**
 * B654 守门：鸣吠法接入综合择日锁——葬事专用面消费
 *
 * 协纪·一行经逐字：鸣吠日=安葬之辰（大葬）、鸣吠对日=破土斩草用（小葬）。
 * ①安葬+鸣吠日→吉+15；②动土+鸣吠对日→吉+15；③错位组合（安葬遇鸣吠对/
 * 动土遇鸣吠日）中性注记不计分；④他事（开业等）不消费（中性 50）；
 * ⑤ALL_METHODS 含 mingfeiMethod（第 15 法）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { mingfeiMethod, getMingfeiKindByDate } from "../../src/engine/date_selection/mingfei";
import { ALL_METHODS } from "../../src/engine/date_selection";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

function ctxOf(event: DateSelectionContext["eventType"]): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "子" as any, facing: "午" as any, eventType: event,
    yearRange: [2024, 2025], monthRange: [1, 12],
  };
}

// 一行经表内已知日干支锚（鸣吠：庚午；鸣吠对：丙寅）——用 getMingfeiKindByDate
// 反查真实公历日，确保干支表与 getDayPillar 历算一致
function findDateOfGanzhi(ganzhi: string, from: { y: number; m: number }): { y: number; m: number; d: number } | null {
  for (let y = from.y; y < from.y + 3; y++) {
    for (let m = from.m; m <= 12; m++) {
      for (let d = 1; d <= 31; d++) {
        const dt = new Date(y, m - 1, d);
        if (dt.getMonth() + 1 !== m || dt.getDate() !== d) continue;
        if (getMingfeiKindByDate(y, m, d) && getDayPillarEq(y, m, d, ganzhi)) return { y, m, d };
      }
    }
  }
  return null;
}
import { getDayPillar } from "../../src/engine/date_selection/utils";
function getDayPillarEq(y: number, m: number, d: number, gz: string): boolean {
  const p = getDayPillar(y, m, d);
  return `${p.stem}${p.branch}` === gz;
}

describe("B654 鸣吠法择日接线锁", () => {
  it("安葬×鸣吠日=吉+15；动土×鸣吠对日=吉+15（一行经分工）", () => {
    const mfDate = findDateOfGanzhi("庚午", { y: 2024, m: 1 });
    expect(mfDate, "鸣吠日庚午可达").toBeTruthy();
    const mf = mingfeiMethod.score(ctxOf("安葬"), mfDate!.y, mfDate!.m, mfDate!.d);
    expect(mf.score).toBe(65);
    expect(mf.auspiciousFactors.join()).toContain("鸣吠日");

    const mfdDate = findDateOfGanzhi("丙寅", { y: 2024, m: 1 });
    expect(mfdDate, "鸣吠对日丙寅可达").toBeTruthy();
    const mfd = mingfeiMethod.score(ctxOf("动土"), mfdDate!.y, mfdDate!.m, mfdDate!.d);
    expect(mfd.score).toBe(65);
    expect(mfd.auspiciousFactors.join()).toContain("鸣吠对日");
  });

  it("错位组合中性不计分：安葬×鸣吠对=50、动土×鸣吠日=50；他事不消费=50", () => {
    const mfDate = findDateOfGanzhi("庚午", { y: 2024, m: 1 })!;
    const mfdDate = findDateOfGanzhi("丙寅", { y: 2024, m: 1 })!;
    expect(mingfeiMethod.score(ctxOf("安葬"), mfdDate.y, mfdDate.m, mfdDate.d).score).toBe(50);
    expect(mingfeiMethod.score(ctxOf("动土"), mfDate.y, mfDate.m, mfDate.d).score).toBe(50);
    expect(mingfeiMethod.score(ctxOf("开业"), mfDate.y, mfDate.m, mfDate.d).score).toBe(50);
    expect(mingfeiMethod.score(ctxOf("嫁娶"), mfdDate.y, mfdDate.m, mfdDate.d).score).toBe(50);
  });

  it("ALL_METHODS 含鸣吠法（第 15 法，id=mingfei）", () => {
    expect(ALL_METHODS.map((m) => m.id)).toContain("mingfei");
    expect(ALL_METHODS.length).toBe(16); // B905 合法扩容：董公法（第 16 法，逐月逐日）
  });

  it("静态锁：UI 面板动态消费 ALL_METHODS（默认全选+动态渲染，无硬编码过滤葬事法）", () => {
    const ui = readFileSync(new URL("../../src/components/panels/FengshuiOpenDatePanel.tsx", import.meta.url), "utf8");
    expect(ui, "默认全选").toContain("ALL_METHODS.map(m => m.id)");
    expect(ui, "动态渲染").toContain("comprehensiveSelection");
    expect(ui).not.toMatch(/\.filter\([^)]*mingfei/); // 防硬编码剔除葬事法
  });
});
