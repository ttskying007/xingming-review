/**
 * B571 守门：跨系神煞锁第四面——文昌三系对拍（B558/B564/B570 延续）。
 *
 * ① 八字 shensha_calc.wenchang ≡ 七政 getWenchangBranch：十干中九干全等
 *   （甲巳/乙午/丙申/丁酉/戊申/己酉/庚亥/壬寅/癸卯），辛为分野：
 *   八字辛子（子平通用，食神禄地） vs 七政辛戌（果老卷二正文特例，B310 校勘）。
 * ② 紫微文昌 = 时辰安星（戌上起子时逆数，《全书》安文昌文曲诀），输入维度
 *   （时辰）≠ 八字/七政（干）——结构律锁：WENCHANG_TABLE[i] = (10 − i) mod 12，
 *   禁止与按干表「对拍统一」（维度不可比，分野登记）。
 */
import { describe, it, expect } from "vitest";
import { GAN_MAP } from "../../src/engine/bazi/shensha_calc";
import { getWenchangBranch } from "../../src/engine/qizheng/qizheng_liunian_helpers";
import { WENCHANG_TABLE } from "../../src/engine/ziwei/ziwei_stars";

const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"] as const;
// 八字食神禄地文昌（shensha_calc wenchang 表导出核）：甲巳乙午丙申丁酉戊申己酉庚亥辛子壬寅癸卯
const BAZI_WENCHANG: Record<string, string> = {
  甲: "巳", 乙: "午", 丙: "申", 丁: "酉", 戊: "申",
  己: "酉", 庚: "亥", 辛: "子", 壬: "寅", 癸: "卯",
};

describe("B571 跨系文昌对拍锁", () => {
  it("① 八字文昌表自洽（shensha_calc 导出与权威表全等）", () => {
    for (const g of GANS) {
      expect(GAN_MAP.wenchang?.[g]?.[0], `八字文昌[${g}]`).toBe(BAZI_WENCHANG[g]);
    }
  });

  it("② 七政 ≡ 八字除辛外九干全等；辛戌分野在位（果老特例，B310）", () => {
    for (const g of GANS) {
      if (g === "辛") {
        expect(getWenchangBranch("辛")).toBe("戌");
      } else {
        expect(getWenchangBranch(g), `七政文昌[${g}]`).toBe(BAZI_WENCHANG[g]);
      }
    }
  });

  it("③ 紫微文昌=戌上起子时逆数结构律：TABLE[i] = (10 − i) mod 12（维度不可比分野锁）", () => {
    expect(WENCHANG_TABLE).toHaveLength(12);
    for (let i = 0; i < 12; i++) {
      expect(WENCHANG_TABLE[i]).toBe(((10 - i) % 12 + 12) % 12);
    }
    // 锚：子时戌宫、卯时未宫、亥时亥宫（逆数链自洽）
    expect(WENCHANG_TABLE[0]).toBe(10);
    expect(WENCHANG_TABLE[3]).toBe(7);
    expect(WENCHANG_TABLE[11]).toBe(11);
  });
});
