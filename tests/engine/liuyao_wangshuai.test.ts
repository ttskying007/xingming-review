/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 六爻旺衰曲线 + 应期分析引擎测试（G7.3a）
 * 覆盖：旺衰分 0-100 范围、月建/日辰生克分项、动爻应期三法、静卦无应期、六合表。
 */

import { describe, it, expect } from "vitest";
import { castByCoin, getDayGanZhi } from "../../src/engine/liuyao/liuyao_engine";
import { CLASH_MAP } from "../../src/engine/constants";
import {
  analyzeWangshuai,
  getSixCombine,
  getBranchElement,
} from "../../src/engine/liuyao/liuyao_wangshuai";

/** 构造一卦：初爻老阳（动），其余少阳 —— 震下坤上（地雷复） */
function makeDongGua(): ReturnType<typeof castByCoin> {
  // 每爻 3 枚铜钱：0=老阳（动），2=少阳（静）
  return castByCoin(
    [
      [0, 0, 0], // 初爻 老阳（动）
      [1, 1, 0], // 二爻 少阳
      [1, 1, 0], // 三爻 少阳
      [1, 1, 0], // 四爻 少阳
      [1, 1, 0], // 五爻 少阳
      [1, 1, 0], // 上爻 少阳
    ],
    {
      question: "测试占",
      castTime: new Date(2026, 7, 18, 10, 30),
      dayGanZhi: { gan: "甲", zhi: "子" },
      monthBranch: "申",
    },
  );
}

/** 静卦：全部少阳 —— 乾卦 */
function makeJingGua(): ReturnType<typeof castByCoin> {
  return castByCoin(
    [
      [1, 1, 0],
      [1, 1, 0],
      [1, 1, 0],
      [1, 1, 0],
      [1, 1, 0],
      [1, 1, 0],
    ],
    {
      castTime: new Date(2026, 7, 18, 10, 30),
      dayGanZhi: { gan: "甲", zhi: "子" },
      monthBranch: "申",
    },
  );
}

describe("六爻旺衰分析", () => {
  it("输出 6 爻旺衰曲线且分数在 0-100", () => {
    const chart = makeDongGua();
    const a = analyzeWangshuai(chart);
    expect(a.yaoList).toHaveLength(6);
    expect(a.curve).toHaveLength(6);
    for (const y of a.yaoList) {
      expect(y.score).toBeGreaterThanOrEqual(0);
      expect(y.score).toBeLessThanOrEqual(100);
      expect(["旺", "相", "休", "囚", "死"]).toContain(y.level);
      expect(y.reasons.length).toBeGreaterThan(0);
    }
  });

  it("月建生我的爻得分高于月建克我的爻", () => {
    // 月建=申（金）：金爻比和/得分高，木爻受克得分低
    const chart = makeDongGua();
    const a = analyzeWangshuai(chart);
    const jinScore = a.yaoList.find((y) => getBranchElement(y.diZhi) === "金")?.score ?? 0;
    const muScore = a.yaoList.find((y) => getBranchElement(y.diZhi) === "木")?.score ?? 0;
    expect(jinScore).toBeGreaterThan(muScore);
  });

  it("动爻产生应期且日期在 60 日内、类型合法", () => {
    const chart = makeDongGua();
    const a = analyzeWangshuai(chart);
    const dong = chart.yaoLines.find((y) => y.isDong);
    expect(dong).toBeDefined();
    expect(a.yingqi.length).toBeGreaterThan(0);
    for (const p of a.yingqi) {
      expect(["逢值", "逢冲", "逢合"]).toContain(p.type);
      expect(p.days).toBeGreaterThanOrEqual(0);
      expect(p.days).toBeLessThan(60);
      // 应期日期地支必与 爻支/冲支/合支 之一相同
      const gz = getDayGanZhi(p.date);
      expect([p.diZhi, CLASH_MAP[p.diZhi], getSixCombine(p.diZhi) ?? ""]).toContain(gz.zhi);
    }
  });

  it("静卦无应期且摘要提示卦静", () => {
    const chart = makeJingGua();
    const a = analyzeWangshuai(chart);
    expect(a.yingqi).toHaveLength(0);
    expect(a.summary).toContain("卦静");
  });

  it("六合表与地支五行映射正确", () => {
    expect(getSixCombine("子")).toBe("丑");
    expect(getSixCombine("寅")).toBe("亥");
    expect(getSixCombine("卯")).toBe("戌");
    expect(getSixCombine("辰")).toBe("酉");
    expect(getSixCombine("巳")).toBe("申");
    expect(getSixCombine("午")).toBe("未");
    expect(getBranchElement("子")).toBe("水");
    expect(getBranchElement("巳")).toBe("火");
  });
});
