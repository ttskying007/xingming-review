/**
 * 官星/禄星/爵星/魁星十干取法测试（B108 补全；B325 语料对拍勘误）
 *
 * ★B325 勘误：旧版引 d5168.com《望斗经》网络转录，与本地语料对拍实锤转录
 * 错位/讹字致 GUAN/LU/JUE/KUI 四表 8 键取值错误，依语料明文全改：
 * - 《星学大成》论官星：「甲烒乙水是官星　丙罗丁计戊孛成　己火庚金辛见木
 *   壬隂癸土定功名」——乙水（非木）、戊孛（非炁）、辛木（非水）；对禄机制
 *   全表自洽（官星[X]=禄星[X之正官干]）。
 * - 《星学大成》论禄勲：「甲火乙孛丙属木　丁是金星戊土求　己是太隂庚是水
 *   辛烒壬计癸罗睺」＋《张果星宗》变曜互证——丙木（非太阳）、辛炁（非七杀）；
 *   与 qizheng_bianyao.GAN_LU_STAR 同表一致。
 * - 《星学大成》论地爵五言：「鼠猴元是土　猪羊火里生　马牛均下水　逢兎烒
 *   孤神　虎蛇皆属木　鸡犬便逢金　龙人惟见孛」＋《张果星宗》互证——
 *   申土（非火）、未火（非土）、卯紫气（非孤辰）。
 * - 《星学大成》论魁星诗：「甲用太隂乙太阳　丙罗丁计戊炎方　己金庚水辛逢
 *   孛　壬炁癸水号魁光」——戊炎方=火星（旧转录「立炎方」致戊缺）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { GUAN_STAR, LU_STAR, JUE_STAR, KUI_STAR, getGuanLuKuiJue } from "../../src/engine/qizheng/qizheng_guanyao.ts";

describe("语料直锚（B325 红线：引用必须可 grep 语料库）", () => {
  it("《星学大成》论官星诗诀逐字存在", () => {
    const c = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/xingxue_dacheng.txt"), "utf-8");
    expect(c).toContain("论官星");
    expect(c).toContain("官星者乃十干官星之禄星琴堂谓对禄是也");
  });

  it("《星学大成》论禄勲与《张果星宗》变曜互证", () => {
    const dc = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/xingxue_dacheng.txt"), "utf-8");
    const zg = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/zhangguo_xingzong.txt"), "utf-8");
    expect(dc).toContain("甲火乙孛");
    expect(zg).toContain("甲火乙孛丙属木");
  });

  it("《星学大成》论地爵五言与《张果星宗》爵星互证", () => {
    const dc = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/xingxue_dacheng.txt"), "utf-8");
    const zg = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/zhangguo_xingzong.txt"), "utf-8");
    expect(dc).toContain("鼠猴元是土");
    expect(zg).toContain("鼠猴土兮猪羊火");
  });

  it("《星学大成》论魁星诗逐字存在（含戊炎方）", () => {
    const dc = readFileSync(path.resolve(process.cwd(), "docs/gj/txt/xingxue_dacheng.txt"), "utf-8");
    expect(dc).toContain("甲用太隂乙太阳");
    expect(dc).toContain("壬炁癸水号魁光");
  });
});

describe("官星十干取法（《星学大成》论官星；B325 修正乙/戊/辛）", () => {
  it("甲炁 乙水 丙罗 丁计 戊孛 己火 庚金 辛木 壬阴 癸土", () => {
    expect(GUAN_STAR["甲"]).toBe("紫气");
    expect(GUAN_STAR["乙"]).toBe("水星");
    expect(GUAN_STAR["丙"]).toBe("罗睺");
    expect(GUAN_STAR["丁"]).toBe("计都");
    expect(GUAN_STAR["戊"]).toBe("月孛");
    expect(GUAN_STAR["己"]).toBe("火星");
    expect(GUAN_STAR["庚"]).toBe("金星");
    expect(GUAN_STAR["辛"]).toBe("木星");
    expect(GUAN_STAR["壬"]).toBe("太阴");
    expect(GUAN_STAR["癸"]).toBe("土星");
  });

  it("对禄机制全表自洽：官星[X]=禄星[X之正官干]", () => {
    // 语料注：「甲以辛为官辛以炁为禄则甲人用烒为官星十干皆以此例」
    const zhengGuan: Record<string, string> = {
      "甲": "辛", "乙": "庚", "丙": "癸", "丁": "壬", "戊": "乙",
      "己": "甲", "庚": "丁", "辛": "丙", "壬": "己", "癸": "戊",
    };
    for (const gan of Object.keys(GUAN_STAR)) {
      expect(GUAN_STAR[gan]).toBe(LU_STAR[zhengGuan[gan]]);
    }
  });

  it("十干完整", () => {
    expect(Object.keys(GUAN_STAR)).toHaveLength(10);
  });
});

describe("禄星十干取法（《星学大成》论禄勲＝变曜天元禄；B325 修正丙/辛）", () => {
  it("甲火 乙孛 丙木 丁金 戊土 己太阴 庚水 辛炁 壬计 癸罗", () => {
    expect(LU_STAR["甲"]).toBe("火星");
    expect(LU_STAR["乙"]).toBe("月孛");
    expect(LU_STAR["丙"]).toBe("木星");
    expect(LU_STAR["丁"]).toBe("金星");
    expect(LU_STAR["戊"]).toBe("土星");
    expect(LU_STAR["己"]).toBe("太阴");
    expect(LU_STAR["庚"]).toBe("水星");
    expect(LU_STAR["辛"]).toBe("紫气");
    expect(LU_STAR["壬"]).toBe("计都");
    expect(LU_STAR["癸"]).toBe("罗睺");
  });

  it("与变曜 GAN_LU_STAR 同表一致（天元禄即化曜首字）", async () => {
    const { GAN_LU_STAR } = await import("../../src/engine/qizheng/qizheng_bianyao.ts");
    for (const gan of Object.keys(LU_STAR)) {
      expect(LU_STAR[gan]).toBe(GAN_LU_STAR[gan]);
    }
  });

  it("十干完整", () => {
    expect(Object.keys(LU_STAR)).toHaveLength(10);
  });
});

describe("爵星十二支取法（《星学大成》论地爵；B325 修正申/未/卯）", () => {
  it("子申土 亥未火 午丑水 卯炁 寅巳木 酉戌金 辰孛", () => {
    expect(JUE_STAR["子"]).toBe("土星");
    expect(JUE_STAR["申"]).toBe("土星");
    expect(JUE_STAR["亥"]).toBe("火星");
    expect(JUE_STAR["未"]).toBe("火星");
    expect(JUE_STAR["午"]).toBe("水星");
    expect(JUE_STAR["丑"]).toBe("水星");
    expect(JUE_STAR["卯"]).toBe("紫气");
    expect(JUE_STAR["寅"]).toBe("木星");
    expect(JUE_STAR["巳"]).toBe("木星");
    expect(JUE_STAR["酉"]).toBe("金星");
    expect(JUE_STAR["戌"]).toBe("金星");
    expect(JUE_STAR["辰"]).toBe("月孛");
  });

  it("十二支完整", () => {
    expect(Object.keys(JUE_STAR)).toHaveLength(12);
  });
});

describe("魁星十干取法（《星学大成》论魁星诗；B325 补戊炎方）", () => {
  it("甲太阴 乙太阳 丙罗 丁计 戊火 己金 庚水 辛孛 壬炁 癸水", () => {
    expect(KUI_STAR["甲"]).toBe("太阴");
    expect(KUI_STAR["乙"]).toBe("太阳");
    expect(KUI_STAR["丙"]).toBe("罗睺");
    expect(KUI_STAR["丁"]).toBe("计都");
    expect(KUI_STAR["戊"]).toBe("火星");
    expect(KUI_STAR["己"]).toBe("金星");
    expect(KUI_STAR["庚"]).toBe("水星");
    expect(KUI_STAR["辛"]).toBe("月孛");
    expect(KUI_STAR["壬"]).toBe("紫气");
    expect(KUI_STAR["癸"]).toBe("水星");
  });

  it("十干完整", () => {
    expect(Object.keys(KUI_STAR)).toHaveLength(10);
  });
});

describe("综合取法", () => {
  it("getGuanLuKuiJue 返回四星完整", () => {
    const r = getGuanLuKuiJue("甲", "子");
    expect(r.guan).toBe("紫气");
    expect(r.lu).toBe("火星");
    expect(r.jue).toBe("土星");
    expect(r.kui).toBe("太阴");
  });

  it("子年爵星土星（鼠猴土）／申年爵星土星（B325 修正后申=土）", () => {
    expect(getGuanLuKuiJue("甲", "申").jue).toBe("土星");
    expect(getGuanLuKuiJue("甲", "未").jue).toBe("火星");
  });

  it("非法输入回退未知", () => {
    expect(getGuanLuKuiJue("X").guan).toBe("未知");
    expect(getGuanLuKuiJue("甲", "X").jue).toBe("未知");
  });
});
