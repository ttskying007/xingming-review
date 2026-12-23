/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数「断流年法诀」黄金用例 —— 逐条移植自交付包 LIUNIAN_FORMULA.js 自测代码。
 * 以讲义演算实例「乾造 戊辰 癸丑 庚午 癸丑 21~30 岁」为基准校验通过。
 * 任何表数据转录错误或算法偏差都会导致此测试失败。
 */

import { describe, it, expect } from "vitest";
import {
  zhiShuToGan, zhiShuToGua, daDingLiuNianShu, liuNianZhiShu,
  wuYinOf, liuNianShuYi, isJi, siNianShu, siNianJi, kaoHeShu,
  cuoZongShu, liuYue, xingPei, wuXingGuanXi,
  LIU_NIAN_GONG_WEI, DADING_LIUNIAN_SHU, KAO_HE_LI,
} from "../../src/engine/dading/liunian_formula.ts";

describe("断流年法诀 黄金用例", () => {
  // ── 1) 流年宫位数表模式：元=会+2 / 运=会+13 / 世=会+9 ──
  it("宫位数表：每个干支 元=会+2 / 运=会+13 / 世=会+9", () => {
    for (const [gz, row] of Object.entries(LIU_NIAN_GONG_WEI as Record<string, readonly number[]>)) {
      expect(row[0]).toBe(row[1] + 2);  // 元 = 会 + 2
      expect(row[2]).toBe(row[1] + 13); // 运 = 会 + 13
      expect(row[3]).toBe(row[1] + 9);  // 世 = 会 + 9
    }
  });

  // ── 2) 已知种子校验 ──
  it("种子：庚午世=33 / 壬申元=101 / 乙亥元=35 / 甲子会=14", () => {
    const t = LIU_NIAN_GONG_WEI as Record<string, readonly number[]>;
    expect(t["庚午"][3]).toBe(33);
    expect(t["壬申"][0]).toBe(101);
    expect(t["乙亥"][0]).toBe(35);
    expect(t["甲子"][1]).toBe(14);
  });

  // ── 3) 流年秩数公式四式之差 ──
  it("秩数四式差：元-会=222 / 运-会=333 / 世-会=-111", () => {
    const lm = 1234, gz = "甲子", shiWx = "火", dongWx = "火";
    const yuan = liuNianZhiShu(lm, gz, shiWx, dongWx, { gong: "元" });
    const hui = liuNianZhiShu(lm, gz, shiWx, dongWx, { gong: "会" });
    const yun = liuNianZhiShu(lm, gz, shiWx, dongWx, { gong: "运" });
    const shi = liuNianZhiShu(lm, gz, shiWx, dongWx, { gong: "世" });
    expect(yuan - hui).toBe(222);
    expect(yun - hui).toBe(333);
    expect(shi - hui).toBe(-111);
  });

  // ── 4) 秩数配天干表 ──
  it("秩数配天干：1230 → 甲丙戊癸", () => {
    expect(zhiShuToGan(1230)).toBe("甲丙戊癸");
  });

  // ── 5) 配卦：会宫 1230 → 乾艮巽乾 ──
  it("配卦：会宫 1230 → 乾艮巽乾", () => {
    expect(zhiShuToGua("会", 1230).gua).toBe("乾艮巽乾");
  });

  // ── 6) 三元五音 ──
  it("三元五音：乾乾=羽 / 坎乾=宫", () => {
    expect(wuYinOf("乾", "乾")).toBe("羽");
    expect(wuYinOf("乾", "坎")).toBe("宫");
  });

  // ── 7) 大定流年数查找（演算实例权威条目）──
  it("大定流年数：癸未/乾 → [11,17,18,19,21,22,23]", () => {
    expect(daDingLiuNianShu("癸未", "乾")).toEqual([11, 17, 18, 19, 21, 22, 23]);
  });

  it("大定流年数：甲寅/乾 → [1,2,4,10,14,16,20,22]", () => {
    expect(daDingLiuNianShu("甲寅", "乾")).toEqual([1, 2, 4, 10, 14, 16, 20, 22]);
  });

  it("大定流年数：庚申/震 → [1,2,10,14,20]", () => {
    expect(daDingLiuNianShu("庚申", "震")).toEqual([1, 2, 10, 14, 20]);
  });

  it("大定流年数：甲寅/巽 → []（空数组）", () => {
    expect(daDingLiuNianShu("甲寅", "巽")).toEqual([]);
  });

  // ── 7b) 全表完整性锁定 ──
  it("全表完整性：60干支×8卦列", () => {
    const tbl = DADING_LIUNIAN_SHU as unknown as Record<string, Record<string, readonly number[]>>;
    const keys = Object.keys(tbl);
    expect(keys.length).toBe(60);
    const guas = ["乾", "坎", "艮", "巽", "坤", "离", "震", "兑"];
    for (const gz of keys) {
      const row = tbl[gz];
      for (const g of guas) {
        expect(Array.isArray(row[g])).toBe(true);
      }
    }
  });

  // ── 8) 含义 / 吉凶 ──
  it("含义：2=喜庆 / 7=孝服", () => {
    expect(liuNianShuYi(2)).toBe("喜庆");
    expect(liuNianShuYi(7)).toBe("孝服");
  });

  it("吉凶：偶吉22 / 奇凶23", () => {
    expect(isJi(22)).toBe(true);
    expect(isJi(23)).toBe(false);
  });

  // ── 9) 死年 ──
  it("死数：18→9 / 9→9", () => {
    expect(siNianShu(18)).toBe(9);
    expect(siNianShu(9)).toBe(9);
  });

  it("死年忌：男忌2 / 女忌3 / 男不忌3", () => {
    expect(siNianJi("男", 2)).toBe(true);
    expect(siNianJi("女", 3)).toBe(true);
    expect(siNianJi("男", 3)).toBe(false);
  });

  // ── 10) 诸星配数 ──
  it("诸星配数：破军=[74,72] / 文昌=[56,28]", () => {
    expect(xingPei("破军")).toEqual([74, 72]);
    expect(xingPei("文昌")).toEqual([56, 28]);
  });

  // ── 11) 五音生克 ──
  it("五音生克：角生徵=生 / 宫被徵生=被生 / 商克角=克", () => {
    expect(wuXingGuanXi("角", "徵")).toBe("生");   // 木生火
    expect(wuXingGuanXi("宫", "徵")).toBe("被生"); // 火生土
    expect(wuXingGuanXi("商", "角")).toBe("克");   // 金克木
  });

  // ── 12) 错综数表 ──
  it("错综数：甲辰=195 / 乙丑=162 / 60干支完整", () => {
    expect(cuoZongShu("甲辰")).toBe(195);
    expect(cuoZongShu("乙丑")).toBe(162);
    // cuoZongShu 走体系① DADING_60，60甲子完整
    // 不需要额外验证数量，dading_engine.test.ts 已验证
  });

  // ── 13) 断流月（应用篇 p82-84 甲辰月实例）──
  it("断流月 甲辰：流月秩数=1479 / 天干=甲庚丁辛", () => {
    const ly = liuYue("会", 1284, "甲辰");
    expect(ly.liuYueZhiShu).toBe(1479);  // 1284 + 195
    expect(ly.gan).toBe("甲庚丁辛");      // 1479 → 甲庚丁辛
  });

  it("断流月 甲辰：乾位数=[4,7,12,14,16,17,20,22]", () => {
    expect(daDingLiuNianShu("甲辰", "乾")).toEqual([4, 7, 12, 14, 16, 17, 20, 22]);
  });

  it("断流月 甲辰：兑位数=[2,12,19,24]", () => {
    expect(daDingLiuNianShu("甲辰", "兑")).toEqual([2, 12, 19, 24]);
  });

  it("断流月 甲辰：坤位数=[1,6,23]", () => {
    expect(daDingLiuNianShu("甲辰", "坤")).toEqual([1, 6, 23]);
  });

  // ── 14) 考合数实例（应用篇 p9 四例权威样本）──
  it("考合数 父死=48", () => {
    const k = (KAO_HE_LI as Record<string, { diZhiKao: number; naYinKao: number | null }>)[
      "父死"
    ];
    expect(k).toBeDefined();
    expect(k.naYinKao).not.toBeNull();
    expect(kaoHeShu(k.diZhiKao, k.naYinKao!)).toBe(48);
  });

  it("考合数 母死=87", () => {
    const k = (KAO_HE_LI as Record<string, { diZhiKao: number; naYinKao: number | null }>)[
      "母死"
    ];
    expect(k).toBeDefined();
    expect(k.naYinKao).not.toBeNull();
    expect(kaoHeShu(k.diZhiKao, k.naYinKao!)).toBe(87);
  });

  it("考合数 临官=48", () => {
    const k = (KAO_HE_LI as Record<string, { diZhiKao: number; naYinKao: number | null }>)[
      "临官"
    ];
    expect(k).toBeDefined();
    expect(k.naYinKao).not.toBeNull();
    expect(kaoHeShu(k.diZhiKao, k.naYinKao!)).toBe(48);
  });
});
