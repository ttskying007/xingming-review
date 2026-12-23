/**
 * B582 守门：流昌/流曲/流魁/流钺实装对拍（ziwei_liuchangqu.ts）
 *
 * 双源锁：
 * ①《全书》安流昌曲诀（甲巳乙午丙戊申丁己酉庚亥辛子壬寅癸卯；曲：甲酉乙申
 *   丙戊午丁己巳庚卯辛寅壬子癸亥）；
 * ② iztro v2.6.1 getChangQuIndexByHeavenlyStem（B581 资料轮 tarball L760-799）
 *   逐干全等；流魁钺 ≡ KUIYUE_QUANSHU（流年干复用命盘律，iztro horoscopeStar 同法）。
 */
import { describe, it, expect } from "vitest";
import { calcLiuChangQu } from "../../src/engine/ziwei/ziwei_liuchangqu";
import { KUIYUE_QUANSHU } from "../../src/engine/ziwei/ziwei_stars";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

// iztro v2.6.1 原文律（按流年干）
const IZTRO_CHANG: Record<string, string> = {
  甲: "巳", 乙: "午", 丙: "申", 丁: "酉", 戊: "申",
  己: "酉", 庚: "亥", 辛: "子", 壬: "寅", 癸: "卯",
};
const IZTRO_QU: Record<string, string> = {
  甲: "酉", 乙: "申", 丙: "午", 丁: "巳", 戊: "午",
  己: "巳", 庚: "卯", 辛: "寅", 壬: "子", 癸: "亥",
};

describe("B582 流昌曲魁钺对拍锁", () => {
  it("① 流昌十干全等（《全书》安流昌诀 ≡ iztro getChangQuIndexByHeavenlyStem）", () => {
    for (const [gan, zhi] of Object.entries(IZTRO_CHANG)) {
      const r = calcLiuChangQu(gan);
      expect(DIZHI[r.liuChang], `流昌[${gan}]`).toBe(zhi);
    }
  });

  it("② 流曲十干全等（《全书》安流曲诀 ≡ iztro）", () => {
    for (const [gan, zhi] of Object.entries(IZTRO_QU)) {
      const r = calcLiuChangQu(gan);
      expect(DIZHI[r.liuQu], `流曲[${gan}]`).toBe(zhi);
    }
  });

  it("③ 流魁钺 ≡ KUIYUE_QUANSHU（流年干复用命盘律，iztro horoscopeStar 同法）", () => {
    for (const gan of Object.keys(IZTRO_CHANG)) {
      const r = calcLiuChangQu(gan);
      expect(r.liuKui, `流魁[${gan}]`).toBe(KUIYUE_QUANSHU.kui[gan]);
      expect(r.liuYue, `流钺[${gan}]`).toBe(KUIYUE_QUANSHU.yue[gan]);
    }
  });

  it("④ 流羊陀对偶回归：B116 流禄表与流昌表不同系（流昌曲按诀独立，防误合并）", () => {
    // 甲年：流禄寅、流昌巳、流曲酉——三曜异宫，结构互异
    const r = calcLiuChangQu("甲");
    expect(r.liuChang).toBe(5); // 巳
    expect(r.liuQu).toBe(9);    // 酉
    expect(r.liuChang).not.toBe(r.liuQu);
  });
});
