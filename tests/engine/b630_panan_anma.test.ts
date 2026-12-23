/**
 * B630 守门：攀鞍补建（马前神煞缺星首例）+ 缺星登记
 *
 * 语料锚：
 * ① 三命通会 L525「论驿马【后一辰为攀鞍，喻人乘马须加鞍也，故论马要攀鞍】」——位序明文；
 * ② 三命通会同段例证「子人马在寅……生日丑在马后为防」（寅马丑=马后一辰，方向互证）；
 * ③ 神峰通考 L1293 马前神煞序列（驿马六害华盖劫杀灾杀年杀月杀亡神将星攀鞍）；
 * ④ 珞琭子「攀鞍践禄者，佩印乘轩」——吉星定性。
 * 位表：申子辰马寅→丑、寅午戌马申→未、巳酉丑马亥→戌、亥卯未马巳→辰。
 * 马前版天煞/地煞/年杀/月杀仅有序列无位序明文——缺星登记，不臆造（红线4）。
 */
import { describe, expect, it } from "vitest";
import { calculatePillarShensha } from "../../src/engine/bazi/bazi_engine.ts";

const DIZHI = "子丑寅卯辰巳午未申酉戌亥".split("");
/** 攀鞍位表：按年支三合组 */
const PANAN: Record<string, string> = {
  "申": "丑", "子": "丑", "辰": "丑",
  "寅": "未", "午": "未", "戌": "未",
  "巳": "戌", "酉": "戌", "丑": "戌",
  "亥": "辰", "卯": "辰", "未": "辰",
};

function pal(yz: string, palaceZhi: string): string[] {
  return calculatePillarShensha(palaceZhi, yz, "子", "甲", "甲", "寅");
}

describe("B630 攀鞍补建守门", () => {
  it("12 年支×12 支柱：攀鞍恰落驿马后一辰（dayZhi 路径同锁）", () => {
    for (const yz of DIZHI) {
      for (const p of DIZHI) {
        const hit = calculatePillarShensha(p, yz, yz, "甲", "甲", "寅").includes("攀鞍");
        expect(hit, `${yz}年${p}柱`).toBe(p === PANAN[yz]);
      }
    }
  });

  it("柱级 dayZhi 路径：子年人日支丑（马后一辰例证原案）触发攀鞍", () => {
    const list = calculatePillarShensha("丑", "子", "丑", "甲", "甲", "寅");
    expect(list).toContain("攀鞍");
    expect(calculatePillarShensha("卯", "子", "卯", "甲", "甲", "寅")).not.toContain("攀鞍");
  });

  it("吉星定性自洽：与驿马同现抽验（子年寅马、丑攀鞍相邻）", () => {
    const l = pal("子", "寅");
    expect(l).toContain("驿马");
    expect(l).not.toContain("攀鞍");
  });
});
