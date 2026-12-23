/**
 * 官星/禄星/爵星/魁星十干取法不变式测试（B334）
 *
 * B325 已完成取法勘误换锚（GUAN/LU/JUE 三表 8 键修正）；B334 补结构不变式：
 * ① 语料直锚：《星学大成》论禄勲「禄者天元禄甲火乙孛丙属木丁是金星戊土求
 *    己是太隂庚是水辛炁壬计癸罗睺」＋《张果星宗》变曜「甲火乙孛丙属木，
 *    丁是金星戊上求。己人太阴庚是水，辛气壬计癸罗睺」——双书互证；
 * ② LU_STAR 与 qizheng_bianyao.GAN_LU_STAR 全表同源一致（两处声明同一口诀）；
 * ③ 官星闭环自洽：官星[X] === 禄星[X 之正官]（十干全验证——B325 勘误的
 *    自洽性判据程序化固化）；
 * ④ JUE_STAR 十二支全覆盖；GUAN/LU/KUI 十干全覆盖无「未知」缺键。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  GUAN_STAR, LU_STAR, JUE_STAR, KUI_STAR, getGuanLuKuiJue,
} from "../../src/engine/qizheng/qizheng_guanyao.ts";
import { GAN_LU_STAR } from "../../src/engine/qizheng/qizheng_bianyao.ts";

const readSrc = (p: string) =>
  readFileSync(path.resolve(process.cwd(), p), "utf-8");

const GANS = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];
const ZHIS = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

/** 天干五行与阴阳 */
const GAN_WUXING: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const YANG = new Set(["甲", "丙", "戊", "庚", "壬"]);

/** X 之正官：克 X 之五行中阴阳异性之干 */
function zhengGuan(x: string): string {
  const ctrl: Record<string, string> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };
  const wantEl = ctrl[GAN_WUXING[x]];
  const wantYang = !YANG.has(x); // 阳见阴、阴见阳
  return GANS.find((g) => GAN_WUXING[g] === wantEl && YANG.has(g) === wantYang)!;
}

describe("B334 语料直锚（双书互证）", () => {
  it("《星学大成》论禄勲「甲火乙孛丙属木」实锚", () => {
    const xd = readSrc("docs/gj/txt/xingxue_dacheng.txt");
    expect(xd).toContain("甲火乙孛丙属木");
    expect(xd).toContain("己是太隂庚是水");
  });
  it("《张果星宗》变曜歌与诀「火孛木金土，月水气计罗」实锚", () => {
    const zg = readSrc("docs/gj/txt/zhangguo_xingzong.txt");
    expect(zg).toContain("甲火乙孛丙属木");
    expect(zg).toContain("火孛木金土");
    expect(zg).toContain("月水气计罗");
  });
});

describe("B334 不变式锁定", () => {
  it("LU_STAR 与 GAN_LU_STAR 全表同源一致", () => {
    for (const g of GANS) {
      expect(LU_STAR[g], `禄星[${g}]`).toBe(GAN_LU_STAR[g]);
    }
  });

  it("官星闭环：官星[X] === 禄星[X之正官]（十干全验证）", () => {
    for (const g of GANS) {
      expect(GUAN_STAR[g], `官[${g}]应=禄[${zhengGuan(g)}]`).toBe(LU_STAR[zhengGuan(g)]);
    }
  });

  it("JUE_STAR 十二支全覆盖且合法星名；GUAN/LU/KUI 十干无缺键", () => {
    for (const z of ZHIS) {
      expect(JUE_STAR[z], `爵星[${z}]缺键`).toBeTruthy();
    }
    const legalStars = new Set(["太阳", "太阴", "木星", "火星", "土星", "金星", "水星", "紫气", "罗睺", "计都", "月孛"]);
    for (const z of ZHIS) expect(legalStars.has(JUE_STAR[z]), `爵星[${z}]=${JUE_STAR[z]}非法`).toBe(true);
    for (const g of GANS) {
      expect(GUAN_STAR[g]).toBeTruthy();
      expect(KUI_STAR[g]).toBeTruthy();
      expect(legalStars.has(KUI_STAR[g]), `魁星[${g}]=${KUI_STAR[g]}非法`).toBe(true);
    }
  });

  it("getGuanLuKuiJue：有效输入四星齐出；无效输入回退「未知」", () => {
    const r = getGuanLuKuiJue("甲", "子");
    expect(r).toEqual({ guan: "紫气", lu: "火星", jue: "土星", kui: "太阴" });
    const bad = getGuanLuKuiJue("X");
    expect(bad.guan).toBe("未知");
    expect(bad.lu).toBe("未知");
    expect(bad.kui).toBe("未知");
    expect(bad.jue).toBe("未知"); // 无支 → 未知
  });

  it("B325 勘误关键键位回归锁：丙禄木星（非太阳）、辛禄紫气（非七杀）、申爵土星（猴讹未之勘误）", () => {
    expect(LU_STAR["丙"]).toBe("木星");
    expect(LU_STAR["辛"]).toBe("紫气");
    expect(JUE_STAR["申"]).toBe("土星");
    expect(JUE_STAR["未"]).toBe("火星");
    expect(KUI_STAR["戊"]).toBe("火星"); // 「戊炎方」
  });
});
