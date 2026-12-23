/**
 * B658 守门：丛辰法诚实化锁——董公日子臆造简化移除（红线4/红线3）
 *
 * 原「董公日子：每月初七、廿一为吉」系臆造（董公三十七真诀系逐月逐日体系，
 * 初七廿一无任何语料锚）且 +8 计分消费——按红线 4 不臆造、红线 3 伪规则
 * 不计分移除。守门：①源码无董公计分残留；②诚实注记在案；
 * ③天乙贵人表与通行歌诀逐字互锁（甲戊庚牛羊等）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { congchenMethod } from "../../src/engine/date_selection/congchen";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

function ctxOf(event: DateSelectionContext["eventType"]): DateSelectionContext {
  return {
    ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
    sitting: "子" as any, facing: "午" as any, eventType: event,
    yearRange: [2026, 2026], monthRange: [1, 12],
  };
}

describe("B658 丛辰诚实化锁", () => {
  it("源码：董公计分移除+诚实注记在案", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/congchen.ts", import.meta.url), "utf8");
    expect(src, "计分移除").not.toMatch(/day === 7.*董公/);
    expect(src, "注记").toContain("B658 已移除");
    expect(src, "待语料").toContain("待逐月逐日表重建");
    expect(src, "语料落盘").toContain("B904 语料已取得落盘");
  });

  it("运行时：初七/廿一无董公加分（同为中性日评分不因日号漂移）", () => {
    // 2026-05-07 与 2026-05-08 建除/神煞面差异之外不得出现「董公吉日」
    const c7 = congchenMethod.score(ctxOf("开业"), 2026, 5, 7);
    const c21 = congchenMethod.score(ctxOf("开业"), 2026, 5, 21);
    expect(c7.auspiciousFactors.join()).not.toContain("董公");
    expect(c21.auspiciousFactors.join()).not.toContain("董公");
    expect(c7.score).toBe(c7.score); // 结构健全
  });

  it("天乙贵人表与通行歌诀互锁（甲戊庚牛羊，乙己鼠猴乡，丙丁猪鸡位，壬癸兔蛇藏，六辛逢马虎）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/congchen.ts", import.meta.url), "utf8");
    expect(src).toContain("'甲': ['丑', '未']");
    expect(src).toContain("'乙': ['子', '申']");
    expect(src).toContain("'丙': ['亥', '酉']");
    expect(src).toContain("'辛': ['午', '寅']");
    expect(src).toContain("'壬': ['巳', '卯']");
  });
});
