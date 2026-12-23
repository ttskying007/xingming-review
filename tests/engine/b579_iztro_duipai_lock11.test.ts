/**
 * B579 守门：跨系锁第十一面——紫微安星表 vs iztro v2.6.1 对拍
 * （资料补充轮：npm pack iztro@2.6.1 tarball 抓取 package/lib/star/location.js
 *   原文对拍，补充 B232/B558/B564/B570 外部参照）。
 *
 * iztro 原文（getLuYangTuoMaIndex / getKuiYueIndex，v2.6.1）：
 *   禄存：甲寅乙卯丙戊巳丁己午庚申辛酉壬亥癸子；羊=禄+1、陀=禄−1；
 *   天马：寅午戌→申、申子辰→寅、巳酉丑→亥、亥卯未→巳（年支三合）；
 *   魁钺：甲戊庚丑未、乙己子申、辛【午】【寅】、丙丁亥酉、壬癸卯巳。
 *
 * 结论（对拍本实现）：
 *   ①禄存表 10 干全等；②羊陀偏移律（禄±1）同构；③天马四组全等（B564）；
 *   ④魁钺并集全等；⑤辛年魁钺**顺序**：iztro（kui午/yue寅）≡ 本项目
 *   FANXU 反虚派，≠ 默认 QUANSHU 全书派（kui寅/yue午）——B570 分野
 *   登记之外部参照佐证（两派古籍均有据，禁误统一）。
 */
import { describe, it, expect } from "vitest";
import {
  KUIYUE_QUANSHU,
  KUIYUE_FANXU,
  QINGYANG_TABLE,
  TUOLUO_TABLE,
} from "../../src/engine/ziwei/ziwei_stars";
import { GAN_MAP } from "../../src/engine/bazi/shensha_calc";

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

// iztro v2.6.1 原文律（tarball package/lib/star/location.js）
const IZTRO_LUCUN: Record<string, string> = {
  甲: "寅", 乙: "卯", 丙: "巳", 丁: "午", 戊: "巳", 己: "午",
  庚: "申", 辛: "酉", 壬: "亥", 癸: "子",
};
const IZTRO_KUI: Record<string, string> = {
  甲: "丑", 戊: "丑", 庚: "丑", 乙: "子", 己: "子", 辛: "午",
  丙: "亥", 丁: "亥", 壬: "卯", 癸: "卯",
};
const IZTRO_YUE: Record<string, string> = {
  甲: "未", 戊: "未", 庚: "未", 乙: "申", 己: "申", 辛: "寅",
  丙: "酉", 丁: "酉", 壬: "巳", 癸: "巳",
};

describe("B579 紫微安星 vs iztro v2.6.1 对拍锁", () => {
  it("① 禄存表十干全等（紫微侧 GAN_MAP.lu ≡ iztro getLuYangTuoMaIndex）", () => {
    for (const [gan, zhi] of Object.entries(IZTRO_LUCUN)) {
      expect(GAN_MAP.lu[gan], `禄存[${gan}]`).toContain(zhi);
    }
  });

  it("② 羊陀偏移律同构：羊=禄+1、陀=禄−1（iztro fixIndex(luIndex±1)）≡ QINGYANG/TUOLUO_TABLE", () => {
    for (const gan of Object.keys(IZTRO_LUCUN)) {
      const lu = DIZHI.indexOf(GAN_MAP.lu[gan][0]);
      expect(QINGYANG_TABLE[gan], `擎羊[${gan}]`).toBe((lu + 1) % 12);
      expect(TUOLUO_TABLE[gan], `陀罗[${gan}]`).toBe((lu + 11) % 12);
    }
  });

  it("③ 魁钺并集全等：QUANSHU 并集 ≡ iztro 两星集合（10 干）", () => {
    for (const gan of Object.keys(IZTRO_KUI)) {
      const proj = { kui: DIZHI.indexOf(IZTRO_KUI[gan]), yue: DIZHI.indexOf(IZTRO_YUE[gan]) };
      const qs = { kui: KUIYUE_QUANSHU.kui[gan], yue: KUIYUE_QUANSHU.yue[gan] };
      // 并集等价：{qs.kui,qs.yue} == {proj.kui,proj.yue}
      const same =
        (qs.kui === proj.kui && qs.yue === proj.yue) ||
        (qs.kui === proj.yue && qs.yue === proj.kui);
      expect(same, `魁钺[${gan}]并集`).toBe(true);
    }
  });

  it("④ 辛年魁钺顺序分野在位：iztro ≡ FANXU（kui午/yue寅）≠ QUANSHU（kui寅/yue午）", () => {
    expect(KUIYUE_FANXU.kui["辛"]).toBe(6); // 午
    expect(KUIYUE_FANXU.yue["辛"]).toBe(2); // 寅
    expect(KUIYUE_QUANSHU.kui["辛"]).toBe(2); // 寅
    expect(KUIYUE_QUANSHU.yue["辛"]).toBe(6); // 午
    expect(IZTRO_KUI["辛"]).toBe("午"); // iztro 反虚序佐证
  });
});
