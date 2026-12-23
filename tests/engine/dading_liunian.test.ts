/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数「数理推流年」编排引擎（体系②）测试。
 * 权威锚点：交付包 大定数排盘.html L1281-1354 编排链 + LIUNIAN_FORMULA.js 自测种子
 * （zhiPeiShu/wxPeiShu/liuNianZhiShu/zhiShuToGua/liuYue 等关键函数见
 *  dading_liunian_formula.test.ts，本文件聚焦「编排层」：世爻/动爻推导、
 *  本命数→流命数→宫位→秩数→配卦→三元五音→大定流年数→12流月 全链路快照）。
 *
 * 演算基准命例：乾造 戊辰 癸丑 庚午 癸丑（本命卦=水天需，纳甲六爻 子寅辰申戌子，
 * 世爻=4爻申金、动爻=6爻子水——均由 NAJIA/SHIWEI/日支定爻位 按表推导）。
 */

import { describe, it, expect } from "vitest";
import {
  calcDaDingLiuNian, deriveShiDongYao, liuNianMonthGanZhi,
  defaultLiuNianList, RI_ZHI_DONG_YAO_POS,
} from "../../src/engine/dading/dading_liunian_runner.ts";
import { zhiPeiShu, wxPeiShu, cuoZongShu } from "../../src/engine/dading/liunian_formula.ts";

const PILLARS = { year: "戊辰", month: "癸丑", day: "庚午", hour: "癸丑" } as const;

describe("断流年编排 · 世爻/动爻推导", () => {
  it("本命卦 = 水天需（河洛起卦 乾造戊辰癸丑庚午癸丑）", () => {
    const sd = deriveShiDongYao(PILLARS, "男");
    expect(sd.benMingGua).toBe("需");
    expect(sd.benMingGuaUp).toBe("坎");
    expect(sd.benMingGuaDn).toBe("乾");
  });

  it("纳甲六爻 = 乾内三(子寅辰) + 坎外三(申戌子)", () => {
    const sd = deriveShiDongYao(PILLARS, "男");
    expect(sd.sixYao).toEqual(["子", "寅", "辰", "申", "戌", "子"]);
  });

  it("世爻 = 需卦 4爻 申金（配数8）", () => {
    const sd = deriveShiDongYao(PILLARS, "男");
    expect(sd.shiYao.pos).toBe(4);
    expect(sd.shiYao.zhi).toBe("申");
    expect(sd.shiYao.wx).toBe("金");
    expect(sd.shiYao.peiShu).toBe(8);
  });

  it("动爻 = 日支午 → 6爻 子水（配数5）", () => {
    const sd = deriveShiDongYao(PILLARS, "男");
    expect(RI_ZHI_DONG_YAO_POS["午"]).toBe(6);
    expect(sd.dongYao.pos).toBe(6);
    expect(sd.dongYao.zhi).toBe("子");
    expect(sd.dongYao.wx).toBe("水");
    expect(sd.dongYao.peiShu).toBe(5);
  });

  it("日支定爻位表完整（12支）且与马川规则一致", () => {
    expect(RI_ZHI_DONG_YAO_POS).toEqual({
      亥: 1, 子: 1, 丑: 2, 戌: 2, 寅: 3, 酉: 3,
      卯: 4, 申: 4, 辰: 5, 未: 5, 巳: 6, 午: 6,
    });
  });
});

describe("断流年编排 · 关键函数种子（LIUNIAN_FORMULA.js 自测段）", () => {
  it("zhiPeiShu / wxPeiShu", () => {
    expect(zhiPeiShu("亥")).toBe(5);
    expect(zhiPeiShu("午")).toBe(6);
    expect(zhiPeiShu("寅")).toBe(7);
    expect(zhiPeiShu("酉")).toBe(8);
    expect(zhiPeiShu("辰")).toBe(9);
    expect(wxPeiShu("水")).toBe(1);
    expect(wxPeiShu("火")).toBe(2);
    expect(wxPeiShu("木")).toBe(3);
    expect(wxPeiShu("金")).toBe(4);
    expect(wxPeiShu("土")).toBe(5);
  });

  it("错综数种子：甲辰=195 / 乙丑=162", () => {
    expect(cuoZongShu("甲辰")).toBe(195);
    expect(cuoZongShu("乙丑")).toBe(162);
  });

  it("五虎遁：甲子年 12 月干支（寅月起）", () => {
    expect(liuNianMonthGanZhi("甲子")).toEqual([
      "丙寅", "丁卯", "戊辰", "己巳", "庚午", "辛未",
      "壬申", "癸酉", "甲戌", "乙亥", "丙子", "丁丑",
    ]);
  });

  it("五虎遁：乙丑年 寅月起戊（乙庚之岁戊为头）", () => {
    expect(liuNianMonthGanZhi("乙丑")[0]).toBe("戊寅");
    expect(liuNianMonthGanZhi("乙丑")).toHaveLength(12);
  });

  it("默认流年列表：1984 起连续 10 年（1984=甲子）", () => {
    expect(defaultLiuNianList(1984)).toEqual([
      "甲子", "乙丑", "丙寅", "丁卯", "戊辰", "己巳",
      "庚午", "辛未", "壬申", "癸酉",
    ]);
  });
});

describe("断流年编排 · 全链路快照（乾造 戊辰癸丑庚午癸丑）", () => {
  const res = calcDaDingLiuNian(PILLARS, "男", ["甲子", "乙丑", "丙寅", "丁卯", "戊辰", "己巳", "庚午", "辛未", "壬申", "癸酉"]);

  it("本命数 = 450（54+162+72+162，辰无年支策）", () => {
    expect(res.benMing).toBe(450);
    expect(res.benMingDetail).toContain("54＋162＋72＋162");
  });

  it("流年甲子：流命数489 → 会位 → 秩数404 → 卦坤乾坤", () => {
    const y = res.years[0];
    expect(y.gz).toBe("甲子");
    expect(y.liuMing).toBe(489);   // 450 − 5×8 − 5 + 84
    expect(y.gong).toBe("会");     // digitSum(489)=21 → 21%4=1 → 会
    expect(y.zhiShu).toBe(404);    // 489 + 14 + 5×(4+0) + 1 + (−120)
    expect(y.gan).toBe("庚癸庚");  // 404 → 庚癸庚
    expect(y.gua).toBe("坤乾坤");  // 会位移干换卦
  });

  it("流年甲子：三元五音 = 羽（坤坤）", () => {
    const y = res.years[0];
    expect(y.sanYuan).toEqual({ tian: "坤", di: "乾", ren: "坤" });
    expect(y.wuYin).toBe("羽");
  });

  it("流年甲子：大定流年数 = [2,4,6,12,14,16,20,22,23]（坤∪乾，去重升序）", () => {
    const y = res.years[0];
    expect(y.shu.map((s) => s.n)).toEqual([2, 4, 6, 12, 14, 16, 20, 22, 23]);
    expect(y.shu.find((s) => s.n === 2)).toMatchObject({ yi: "喜庆", ji: true });
    expect(y.shu.find((s) => s.n === 23)).toMatchObject({ ji: false }); // 奇凶
  });

  it("流年甲子：12 流月齐备，首月丙寅 秩414 卦坤坎坤", () => {
    const y = res.years[0];
    expect(y.liuYue).toHaveLength(12);
    expect(y.liuYue.map((m) => m.yueGz)).toEqual(liuNianMonthGanZhi("甲子"));
    const m1 = y.liuYue[0];
    expect(m1.liuYueZhiShu).toBe(414); // 404 + 错综数丙寅10
    expect(m1.gan).toBe("庚甲庚");
    expect(m1.gua).toBe("坤坎坤");
    expect(m1.cuoZongShu).toBe(10);
    expect(Array.isArray(m1.jue)).toBe(true);
  });

  it("流年乙丑：宫位/秩数正确（乙丑错综162）", () => {
    const y = res.years[1];
    expect(y.gz).toBe("乙丑");
    expect(y.liuMing).toBe(450 - 40 - 5 + 162); // = 567
    expect(y.zhiShu).toBeGreaterThan(0);
  });

  it("calcSteps 覆盖编排全链（本命卦→世爻→动爻→本命数→逐流年→断流月）", () => {
    expect(res.calcSteps.some((s) => s.includes("本命卦（河洛起卦）：需"))).toBe(true);
    expect(res.calcSteps.some((s) => s.includes("世爻：第4爻 申"))).toBe(true);
    expect(res.calcSteps.some((s) => s.includes("动爻：日支午定第6爻 子"))).toBe(true);
    expect(res.calcSteps.some((s) => s.includes("本命数：450"))).toBe(true);
    expect(res.calcSteps.some((s) => s.includes("流年甲子：流命数 489"))).toBe(true);
    expect(res.calcSteps.some((s) => s.includes("流年甲子断流月"))).toBe(true);
    // 流年数含义+吉凶快照
    const y = res.years[0];
    expect(y.shu.map((s) => `${s.n}${s.ji ? "吉" : "凶"}`)).toEqual(["2吉", "4吉", "6吉", "12吉", "14吉", "16吉", "20吉", "22吉", "23凶"]);
  });
});
