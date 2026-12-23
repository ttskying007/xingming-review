/**
 * B627 守门：玉贵/天贵语料定案锁（B618 defer 结案）
 *
 * 张果星宗 L460-470 重勘（B618 旧判「夜贵歌后四干残缺」推翻）：
 * ① 天乙诀十干完整：「甲见未，戊庚在丑乙申位。己子丙酉辛居寅，丁亥壬兔巳逢癸」
 *    ——「巳逢癸」为支属干倒装句式（癸→巳），与通行昼贵表全同；
 * ② 玉堂诀十干完整：「甲见丑，戊庚在未丁居酉。丙亥乙子巳逢申，壬己癸卯辛午守」
 *    ——「巳逢申」同构倒装（壬→巳、己→申），重建表 = 通行夜贵表：
 *    甲丑 乙子 丙亥 丁酉 戊未 己申 庚未 辛午 壬巳 癸卯；
 * ③ 「夜贵=昼贵两支互换」候选律全十干合验通过（B618 三干待证 → 十干全证）。
 *
 * B926 更新（合法）：旧守门曾锁「玉贵≡天贵≡天乙合并位」为「合并口径伪影（合法别名）」，
 * 并登记「昼/夜分用细化」待办；B925/B926 已完成该细化——
 *   天贵 = 《三车一览·论天官贵人》十干表（甲未/乙辰/丙巳/丁寅/戊卯/己酉/庚亥/辛申/壬戌/癸午）；
 *   玉贵 = 张果玉堂诀（阴贵/夜贵表，即上②的 NIGHT_GUI）。
 * 故本锁改为：两星各自按语料表命中，且与天乙合并位不再完全重合。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const GANS = "甲乙丙丁戊己庚辛壬癸".split("");
/** 通行昼贵表（张果天乙诀重建） */
const DAY_GUI: Record<string, string> = {
  "甲": "未", "乙": "申", "丙": "酉", "丁": "亥", "戊": "丑",
  "己": "子", "庚": "丑", "辛": "寅", "壬": "卯", "癸": "巳",
};
/** 张果玉堂诀重建夜贵表 */
const NIGHT_GUI: Record<string, string> = {
  "甲": "丑", "乙": "子", "丙": "亥", "丁": "酉", "戊": "未",
  "己": "申", "庚": "未", "辛": "午", "壬": "巳", "癸": "卯",
};
const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

describe("B627 玉贵天贵语料定案锁", () => {
  it("昼/夜贵两支互换律全十干合验（B618 候选律定案）", () => {
    for (const g of GANS) {
      expect(DIZHI.indexOf(NIGHT_GUI[g]), `夜贵[${g}]=${NIGHT_GUI[g]} 为地支`).toBeGreaterThanOrEqual(0);
      // 每干昼位+夜位 = repo getTianyi 合并双支
      const merged = [DAY_GUI[g], NIGHT_GUI[g]].sort().join("");
      expect(merged, `${g} 昼夜互换律`).toBe(
        { "甲": "丑未", "乙": "子申", "丙": "亥酉", "丁": "亥酉", "戊": "丑未", "己": "子申", "庚": "丑未", "辛": "午寅", "壬": "卯巳", "癸": "卯巳" }[g]!
      );
    }
  });

  it("B926 定案：天贵=三车天官贵人表 / 玉贵=张果玉堂诀阴贵表（十干全扫）", () => {
    /** 《三车一览·论天官贵人》十干表（B925） */
    const TIANGUAN: Record<string, string> = { "甲": "未", "乙": "辰", "丙": "巳", "丁": "寅", "戊": "卯", "己": "酉", "庚": "亥", "辛": "申", "壬": "戌", "癸": "午" };
    for (const g of GANS) {
      // 玉贵 = 玉堂诀（阴贵表）位命中
      expect(calculatePalaceShensha(NIGHT_GUI[g], "子", "子", g, g, "寅", "子"), `${g}日玉贵@${NIGHT_GUI[g]}`).toContain("玉贵");
      // 天贵 = 天官贵人位命中（与天乙/玉堂位无关）
      expect(calculatePalaceShensha(TIANGUAN[g], "子", "子", g, g, "寅", "子"), `${g}日天贵@${TIANGUAN[g]}`).toContain("天贵");
      // 负断言：昼贵位不再兼作玉贵（除个别干重合外）
      if (DAY_GUI[g] !== NIGHT_GUI[g] && DAY_GUI[g] !== TIANGUAN[g]) {
        const l = calculatePalaceShensha(DAY_GUI[g], "子", "子", g, g, "寅", "子");
        expect(l, `${g}日昼贵位不应为玉贵`).not.toContain("玉贵");
      }
    }
  });

  it("天乙贵人宫层补建（B926）：十干双位命中", () => {
    for (const g of GANS) {
      const list = calculatePalaceShensha(DAY_GUI[g], "子", "子", g, g, "寅", "子");
      expect(list, `${g}日 昼贵位天乙`).toContain("天乙贵人");
      expect(calculatePalaceShensha(NIGHT_GUI[g], "子", "子", g, g, "寅", "子"), `${g}日 夜贵位天乙`).toContain("天乙贵人");
    }
  });
});
