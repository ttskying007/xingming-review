/**
 * B648 守门：黄幡补建锁（豹尾对冲=三合墓位，协纪广圣历口径）
 *
 * 锚：协纪辨方书·广圣历逐字「黄幡：寅午戌岁在戌，申子辰岁在辰，亥卯未岁在未，
 * 巳酉丑岁在丑」+「豹尾常居黄幡对冲」+张果例四黄旛行（两组互错系抄讹，B239 判例）。
 * B648 回查钥匙（同文件歌诀遗漏普查）：例三/例四其余行歌诀均双源在案，黄幡唯一缺。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";
import { readFileSync } from "node:fs";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
const HUANGFAN = [4, 1, 10, 7]; // 申子辰→辰/巳酉丑→丑/寅午戌→戌/亥卯未→未（年支%4 组位）

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B648 黄幡补建锁", () => {
  it("12 年支恰位：黄幡@三合墓位（协纪四组）+豹尾对冲互证", () => {
    for (let y = 0; y < 12; y++) {
      const yz = DIZHI[y];
      const hf = DIZHI[HUANGFAN[y % 4]];
      expect(pal(yz, hf), `${yz}年黄幡@${hf}`).toContain("黄幡");
      // 豹尾对冲自洽：豹尾位 push 与黄幡位相冲
      const bw = DIZHI[[10, 7, 4, 1][y % 4]];
      expect(pal(yz, bw), `${yz}年豹尾@${bw}`).toContain("豹尾");
      expect((DIZHI.indexOf(hf) + 6) % 12).toBe(DIZHI.indexOf(bw));
    }
  });

  it("静态锁：协纪四组逐字+张果例四黄旛行+豹尾对冲诀在案", () => {
    const zg = readFileSync(new URL("../../docs/gj/txt/zhangguo_xingzong.txt", import.meta.url), "utf8");
    expect(zg).toContain("黄旛：命限忌，辰丑未戌辰丑未戌辰丑未戌");
    expect(zg).toContain("豹尾：同　上，戌未辰丑戌未辰丑戌未辰丑");
    const eng = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(eng).toContain('list.push("黄幡")');
    expect(eng).toContain("黄幡：寅午戌岁在戌，申子辰岁在辰，亥卯未岁在未");
  });
});
