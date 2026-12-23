/**
 * B1651 羊刃歌×GAN_MAP.yangren 单源一致性锁（L1677-1678）
 * 歌诀：「甲禄到寅，卯为羊刃，乙禄卯，辰为羊刃。丙戊禄己，午为羊刃。丁己禄午，未为羊刃。
 *        庚禄申，酉为羊刃。辛禄酉，戌为羊刃。壬禄亥，子为羊刃。癸禄子，丑为羊刃。禄前一位是也。」
 */
import { describe, it, expect } from "vitest";
import { GAN_MAP } from "../../src/engine/bazi/shensha_calc.ts";

describe("B1651 羊刃歌单源一致性锁", () => {
  it("锁1 羊刃歌表逐干与 GAN_MAP.yangren 一致", () => {
    const GE = { 甲: "卯", 乙: "辰", 丙: "午", 丁: "未", 戊: "午", 己: "未", 庚: "酉", 辛: "戌", 壬: "子", 癸: "丑" };
    for (const [gan, zhi] of Object.entries(GE)) {
      expect(GAN_MAP.yangren[gan as keyof typeof GAN_MAP.yangren]).toEqual([zhi]);
    }
  });

  it("锁2 阴干归禄库定义（乙辰/丁未/己未/辛戌/癸丑 与阴刃注一致）", () => {
    expect(GAN_MAP.yangren["乙"]).toEqual(["辰"]);
    expect(GAN_MAP.yangren["辛"]).toEqual(["戌"]);
  });
});
