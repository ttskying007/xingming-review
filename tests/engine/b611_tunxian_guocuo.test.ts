/**
 * B611 守门：吞陷煞勘误（真 bug 第 14 例，P2）
 *
 * 语料锚：三命通会 L714 / 源海子平 L1822 同文吞陷煞歌（双源一致）：
 * 「猪犬羊逢虎必伤 猴蛇相会树头亡 犬逢鸡子遭徒配 赶蛇歌走远乡
 *   鼠见犬来须恶死 马牛遇虎定相戕 猴逢犬难廻避 龙来龙上水中殃
 *   凡人若値临时日 三合为灾仔细详【以年支为主】」
 *
 * 逐字确定四句实装：亥戌未→寅、午丑→寅、子→戌、申→戌；
 * 歧义句（猴蛇相会/犬逢鸡子/赶蛇/龙来龙上）不臆造（红线 4），留待校勘。
 * 旧 map（除子外全 +7 位移）与歌诀仅鼠见犬一句吻合，无锚废置。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

/** 固定其余柱参数，仅变化年支/宫位支 */
function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "甲子", "甲", "甲", "子", "子");
}

describe("B611 吞陷煞勘误守门", () => {
  it("确定映射：亥戌未丑午年见寅宫触发（猪犬羊逢虎/马牛遇虎）", () => {
    for (const yz of ["亥", "戌", "未", "午", "丑"]) {
      expect(pal(yz, "寅"), `${yz}年寅宫`).toContain("吞陷");
    }
  });

  it("确定映射：子申年见戌宫触发（鼠见犬来/猴逢犬难）", () => {
    expect(pal("子", "戌")).toContain("吞陷");
    expect(pal("申", "戌")).toContain("吞陷");
  });

  it("旧 +7 位移废置：卯酉、辰亥、巳子、酉辰、戌巳、亥午不再触发", () => {
    expect(pal("卯", "酉")).not.toContain("吞陷"); // 旧 map 卯→酉
    expect(pal("辰", "亥")).not.toContain("吞陷"); // 旧 map 辰→亥
    expect(pal("巳", "子")).not.toContain("吞陷"); // 旧 map 巳→子
    expect(pal("酉", "辰")).not.toContain("吞陷"); // 旧 map 酉→辰
    expect(pal("戌", "巳")).not.toContain("吞陷"); // 旧 map 戌→巳
    expect(pal("亥", "午")).not.toContain("吞陷"); // 旧 map 亥→午
  });

  it("寅年旧行为保留：寅年无吞陷（歌诀无寅→X 逐字映射）", () => {
    expect(pal("寅", "申")).not.toContain("吞陷"); // 旧 map 寅→申 已废置
  });

  it("bazi_engine 源码静态锁：旧 swallowMap 已废置、新 tunxianMap 含确定四句", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).not.toContain("swallowMap");
    expect(src).toContain("tunxianMap");
    expect(src).toMatch(/"亥": \["寅"\], "戌": \["寅"\], "未": \["寅"\]/);
    expect(src).toMatch(/"午": \["寅"\], "丑": \["寅"\]/);
    expect(src).toMatch(/"子": \["戌"\], "申": \["戌"\]/);
  });
});
