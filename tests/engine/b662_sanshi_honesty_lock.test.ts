/**
 * B662 守门：三式法诚实化锁——奇门/六壬/太乙臆造三段移除（红线4/红线3）
 * + 正五行表值通过锁（24 山全对）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { sanshiMethod } from "../../src/engine/date_selection/sanshi";
import type { DateSelectionContext } from "../../src/engine/date_selection/types";

describe("B662 三式诚实化锁", () => {
  it("源码：三段臆造计分移除+待办注记在案", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/sanshi.ts", import.meta.url), "utf8");
    expect(src, "表定义残留").not.toMatch(/const QIMEN_JIGE/);
    expect(src, "表定义残留").not.toMatch(/const LIUREN_JISHE/);
    expect(src).not.toContain("太乙吉日");
    expect(src).toContain("B662");
    expect(src).toContain("qimen_engine");
  });

  it("运行时：非德日无臆造加分漂移（B665 真排盘接线后仍无静态表加分）", () => {
    const ctx: DateSelectionContext = {
      ownerBazi: { year: { stem: "甲", branch: "子" }, month: { stem: "丙", branch: "寅" }, day: { stem: "戊", branch: "午" }, hour: { stem: "庚", branch: "申" } } as any,
      sitting: "午" as any, facing: "子" as any, eventType: "开业",
      yearRange: [2026, 2026], monthRange: [1, 12],
    };
    const c = sanshiMethod.score(ctx, 2026, 6, 15);
    // 天德月德 8+8 + B665 真排盘吉面 10+10 上限——不得超 86（无静态表 +12/+8/+8）
    expect(c.score).toBeLessThanOrEqual(86);
    expect(c.auspiciousFactors.join()).not.toContain("临日");
  });

  it("正五行表值通过锁：MOUNTAIN_WUXING 24 山全对（B661 同法抽查）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/zhengwuxing.ts", import.meta.url), "utf8");
    const canon: Record<string, string> = {
      壬: "水", 子: "水", 癸: "水", 丑: "土", 艮: "土", 寅: "木",
      甲: "木", 卯: "木", 乙: "木", 辰: "土", 巽: "木", 巳: "火",
      丙: "火", 午: "火", 丁: "火", 未: "土", 坤: "土", 申: "金",
      庚: "金", 酉: "金", 辛: "金", 戌: "土", 乾: "金", 亥: "水",
    };
    const mw = src.match(/MOUNTAIN_WUXING[^{]*\{([\s\S]*?)\};/);
    expect(mw).toBeTruthy();
    let n = 0;
    for (const m of mw![1].matchAll(/'([^'])':\s*'([^']+)'/g)) {
      expect(m[2], `${m[1]}山正五行`).toBe(canon[m[1]]);
      n++;
    }
    expect(n).toBe(24);
  });
});
