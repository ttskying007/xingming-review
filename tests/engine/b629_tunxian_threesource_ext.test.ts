/**
 * B629 守门：吞陷煞歧义句三源互校定案增补（B627 句式法迁移；B611 增补批）
 *
 * 三源：三命通会 L714 / 神峰通考 L1293 / 五行精纪 L3036（吞餤杀异本）
 * ① 辰→辰：「龙来龙上水中殃」(三命) + 「龙来龙去水中殃」(神峰) +
 *    「龙上见龙波浪起，船行须忌水中央」(精纪直陈)——三源互证唯一自指读法；
 * ② 酉→戌：「犬逢鸡子遭徒配」(三命/神峰，倒装=鸡子(酉子)逢犬戌) +
 *    「鼠鸡逐犬遭从厄」(精纪直陈)——双源互证；
 * ③ 保持歧义（红线4）：蛇猴相会（申巳互见方向不唯一）、兔赶蛇（神峰「兔猴逢犬」
 *    内卯→戌自冲突、精纪单源卯→巳）、牛到牛宫（精纪异本单源丑→丑 vs 三命双源丑→寅）。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B629 吞陷三源互校定案增补守门", () => {
  it("辰→辰：辰年辰宫触发（龙来龙上/龙上见龙），他宫不触发", () => {
    expect(pal("辰", "辰")).toContain("吞陷");
    for (const p of DIZHI.filter((z) => z !== "辰")) {
      expect(pal("辰", p), `辰年${p}宫`).not.toContain("吞陷");
    }
  });

  it("酉→戌：酉年戌宫触发（犬逢鸡子/鼠鸡逐犬），旧位酉辰不复活", () => {
    expect(pal("酉", "戌")).toContain("吞陷");
    expect(pal("酉", "辰")).not.toContain("吞陷"); // 旧 +7 位移废置保持
    for (const p of DIZHI.filter((z) => z !== "戌")) {
      expect(pal("酉", p), `酉年${p}宫`).not.toContain("吞陷");
    }
  });

  it("B611 已定案六位回归不破坏（亥戌未午丑→寅、子申→戌）", () => {
    for (const yz of ["亥", "戌", "未", "午", "丑"]) expect(pal(yz, "寅")).toContain("吞陷");
    expect(pal("子", "戌")).toContain("吞陷");
    expect(pal("申", "戌")).toContain("吞陷");
    // 辰年寅宫不得因增补误伤
    expect(pal("辰", "寅")).not.toContain("吞陷");
  });
});
