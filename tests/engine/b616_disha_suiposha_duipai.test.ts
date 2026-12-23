/**
 * B616 守门：的杀（破碎煞）位表勘误（真 bug 第 18 例，P2）——劫煞对冲无锚废置
 *
 * 四源同向定案（子午卯酉→巳 / 寅申巳亥→酉 / 辰戌丑未→丑）：
 * ① 星学大成「论的煞一名破碎煞」：「夫金乃太白之星将军之象，子午卯酉的在巳，寅申巳亥
 *    的在酉，辰戌丑未的在丑，秉煞最重」；
 * ② 张果星宗地支吉凶星例三：「的杀：主破败，巳丑酉巳丑酉巳丑酉巳丑酉」（子→巳、丑→丑、
 *    寅→酉…）且紧随「破碎：同　上」；
 * ③ 张果星宗的杀诗：「子午卯酉蛇头问口，寅申巳亥鸡头粉碎，辰戌丑未牛头大忌，又谓之破碎」；
 * ④ 神峰通考·太白星条：「子午卯酉的在巳，寅申巳亥的在酉，辰戌丑未的在丑」。
 * 旧「劫煞对冲」无古籍锚且四组与亡神（申子辰→亥等）全同——自我复制实锤。
 */
import { describe, expect, it } from "vitest";
import { calculatePalaceShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");

function pal(yearZhi: string, palaceZhi: string): string[] {
  return calculatePalaceShensha(palaceZhi, yearZhi, "子", "甲", "甲", "寅", "子");
}

describe("B616 的杀（破碎煞）位表勘误守门", () => {
  it("12 年支全对拍：四仲巳/四孟酉/四季丑；旧劫煞对冲位不命中", () => {
    for (const y of DIZHI) {
      const i = DIZHI.indexOf(y);
      const isZhong = [0, 3, 6, 9].includes(i); // 子午卯酉
      const isMeng = [2, 5, 8, 11].includes(i); // 寅申巳亥
      const want = isZhong ? "巳" : isMeng ? "酉" : "丑";
      expect(pal(y, want), `${y}年的杀@${want}`).toContain("的杀");
      // 旧位（劫煞对冲=亡神位）不再命中
      const jiu = ["申", "子", "辰"].includes(y) ? "亥" : ["寅", "午", "戌"].includes(y) ? "巳" : ["巳", "酉", "丑"].includes(y) ? "申" : "寅";
      if (jiu !== want) {
        expect(pal(y, jiu), `${y}年旧位${jiu}`).not.toContain("的杀");
      }
    }
  });

  it("的杀不再与亡神全同：至少一组年支两者的煞位分家", () => {
    // 旧口径的杀≡亡神（申子辰→亥等）；新口径子年杀在巳、亡神在亥，分家
    const zi = pal("子", "亥");
    expect(zi).toContain("亡神");
    expect(zi).not.toContain("的杀");
    expect(pal("子", "巳")).toContain("的杀");
  });

  it("破碎同型锚（张果例三破碎同上）：的杀位表=破碎位表，破碎未实装不冲突", () => {
    // 的杀@四仲巳 与咸池（申子辰→酉）分位不撞
    expect(pal("子", "巳")).toContain("的杀");
    expect(pal("子", "酉")).toContain("咸池");
  });

  it("bazi_engine 源码静态锁：的杀=四仲巳/四孟酉/四季丑 且勘误注记在案", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("../../src/engine/bazi/bazi_engine.ts", import.meta.url), "utf8");
    expect(src).toMatch(/53\. 的杀（一名破碎煞；四仲巳\/四孟酉\/四季丑）：B616 勘误/);
    expect(src).toMatch(/\["子", "午", "卯", "酉"\]\.includes\(yearZhi\) && palaceZhi === "巳"/);
  });
});
