/**
 * B684 守门：斗首值令注记层实装锁（B672 待办消账·注记层形态）——
 * B606 月建口径（1丑…12子）→ 斗首五行旺相休囚死状态，仅注记不叠分
 * （B521 谨慎模式：量化加重须真值标定；取证原文「生旺墓绝」在案待重建）。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { doushouMethod } from "../../src/engine/date_selection/doushou";

const SRC = readFileSync(new URL("../../src/engine/date_selection/doushou.ts", import.meta.url), "utf8");

const ctxOf = () => ({ sitting: "子", eventType: "marriage" }) as any; // 斗首土

describe("B684 斗首值令注记锁", () => {
  it("静态锁：B606 月建表逐位（1丑土/3卯木/6午火/8申金/11亥水/12子水）", () => {
    expect(SRC).toContain("['土', '木', '木', '土', '火', '火', '土', '金', '金', '土', '水', '水']");
    expect(SRC).toContain("B684");
    expect(SRC).toContain("不叠加计分");
  });

  it("运行时状态对拍：斗首土 1月丑令=旺/5月巳令=相/11月亥令=囚", () => {
    expect(doushouMethod.score!(ctxOf(), 2026, 1, 15).overallAnalysis).toContain("（月令旺）");
    expect(doushouMethod.score!(ctxOf(), 2026, 5, 15).overallAnalysis).toContain("（月令相）");
    expect(doushouMethod.score!(ctxOf(), 2026, 11, 15).overallAnalysis).toContain("（月令囚）");
  });

  it("B521 红线：值令不改变计分（同日不同月评分差异仅来自四柱/神煞面）", () => {
    // 同一日期月令注记不影响 score——静态验证无 youqi 计分分支
    expect(SRC).not.toMatch(/if \(youqi\) \{ score/);
  });
});
