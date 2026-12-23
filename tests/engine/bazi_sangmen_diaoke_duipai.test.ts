/**
 * 八字丧门/吊客对拍（B237）
 *
 * 语料锚（三源一致）：
 * - 《神峰通考·鸾喜二德解神歌》后凶神类表：「丧门：子生人见寅字，丑生人见卯字…」（岁前二辰，+2）；
 *   「吊客：子→戌，丑→亥…」（岁后二辰，−2）——docs/gj/txt/shenfeng_tongkao.txt L1248
 * - 《协纪辨方书》蓬瀛书：「丧门者岁之凶神也…常居岁前二辰…子年在寅顺行十二辰」；
 *   「吊客…常居岁后二辰…子年在戌顺行十二辰」——docs/gj/txt/xieli_bianfang.txt L533/L537
 * - 紫微《全书》岁前十二神丧门=岁建+2（B232 已考同构）
 *
 * 引擎旧值丧门=年支+4、吊客=年支+8 均无古籍锚，B237 勘误废置。
 */
import { describe, expect, it } from "vitest";
import { calculatePillarShensha, calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

const probe = (zhi: string, yearZhi: string) =>
  calculatePillarShensha(zhi, yearZhi, "子", "甲", "甲", "子");

describe("八字丧门/吊客 B237 对拍", () => {
  it("丧门=岁前二辰：12 支全对拍（旧 +4 错位不命中）", () => {
    for (let z = 0; z < 12; z++) {
      const sm = (z + 2) % 12;
      expect(probe(DIZHI[sm], DIZHI[z]), `${DIZHI[z]}年丧门应在${DIZHI[sm]}`).toContain("丧门");
      const oldPos = (z + 4) % 12;
      expect(probe(DIZHI[oldPos], DIZHI[z]), `${DIZHI[z]}年旧错位${DIZHI[oldPos]}不应含丧门`).not.toContain("丧门");
    }
  });

  it("吊客=岁后二辰：12 支全对拍（旧 +8 错位不命中）", () => {
    for (let z = 0; z < 12; z++) {
      const dk = (z - 2 + 12) % 12;
      expect(probe(DIZHI[dk], DIZHI[z]), `${DIZHI[z]}年吊客应在${DIZHI[dk]}`).toContain("吊客");
      const oldPos = (z + 8) % 12;
      expect(probe(DIZHI[oldPos], DIZHI[z]), `${DIZHI[z]}年旧错位${DIZHI[oldPos]}不应含吊客`).not.toContain("吊客");
    }
  });

  it("宫位层 calculatePalaceShensha 与柱层同构（子年：丧门寅/吊客戌）", () => {
    expect(calculatePalaceShensha("寅", "子", "子", "甲", "甲", "子", "子")).toContain("丧门");
    expect(calculatePalaceShensha("戌", "子", "子", "甲", "甲", "子", "子")).toContain("吊客");
    expect(calculatePalaceShensha("辰", "子", "子", "甲", "甲", "子", "子")).not.toContain("丧门");
    expect(calculatePalaceShensha("申", "子", "子", "甲", "甲", "子", "子")).not.toContain("吊客");
  });
});
