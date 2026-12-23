/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 批1 回归测试：R2 八字格局-大运/大运-流年相互作用引擎、
 * R4 大定数流年全量显示（>40 不截断 + 条文 + 推算步骤）、
 * R5 历史大事默认设空。
 */

import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";
import { calculateBaziScoring } from "../../src/engine/bazi/bazi_scoring.ts";
import {
  analyzeGejuDayunImpact,
  analyzeDayunLiunianInteraction,
  analyzeAllDayunLiunian,
} from "../../src/engine/bazi/geju_dayun_interaction.ts";
import { runDading } from "../../src/engine/runners/dading_runner.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

// ============================================================
// R5：历史大事默认设空
// ============================================================

describe("R5 历史大事回测默认设空", () => {
  it("useRealityContext 默认 knownEventsText 为空字符串（无假示例数据）", () => {
    const src = readFileSync(
      new URL("../../src/hooks/useRealityContext.ts", import.meta.url),
      "utf8",
    );
    expect(src).toContain('useState<string>("")');
    // 旧版假数据默认值必须移除
    expect(src).not.toContain("2018: 结婚");
    expect(src).not.toContain("2023: 职位晋升且获大财");
  });
});

// ============================================================
// R4：大定数流年全量 + 条文 + 推算步骤
// ============================================================

/** 最小四柱夹具：runDading 仅读取各柱 ganzhi 字段 */
function dadingChart(year: string, month: string, day: string, hour: string): BaziChart {
  return {
    year: { ganzhi: year },
    month: { ganzhi: month },
    day: { ganzhi: day },
    hour: { ganzhi: hour },
  } as unknown as BaziChart;
}

describe("R4 大定数流年全量显示", () => {
  const bazi = dadingChart("甲子", "丙寅", "戊寅", "壬子");
  const birth = new Date(1984, 0, 1);

  it("流年全量输出超过 40 年（不再截断）", () => {
    const res = runDading(bazi, birth, { gender: "男" });
    expect(res.dadingResult).toBeDefined();
    const flow = res.dadingResult!.flow;
    expect(flow.length).toBeGreaterThan(40);
    expect(flow.length).toBeGreaterThanOrEqual(80);
  });

  it("每年携带公历年/条文/推算步骤/等级", () => {
    const res = runDading(bazi, birth, { gender: "男" });
    for (const fy of res.dadingResult!.flow) {
      expect(fy.age).toBeGreaterThan(0);
      expect(fy.year).toBeGreaterThan(1980);
      expect(fy.clause.length).toBeGreaterThan(0);
      expect(fy.steps.length).toBeGreaterThanOrEqual(3);
      expect(["吉", "小吉", "平", "小凶", "凶"]).toContain(fy.level);
    }
  });

  it("年龄与公历年连续递增且年份=出生年+年龄-1", () => {
    const res = runDading(bazi, birth, { gender: "男" });
    const flow = res.dadingResult!.flow;
    for (let i = 0; i < flow.length; i++) {
      expect(flow[i].age).toBe(i + 1);
      expect(flow[i].year).toBe(1984 + i);
    }
  });

  it("推算步骤覆盖七步链关键环节（六神/卦变/宫位/生克/用忌/神煞/条文）", () => {
    const res = runDading(bazi, birth, { gender: "男" });
    const joined = res.dadingResult!.flow.map((f) => f.steps.join("")).join("");
    expect(joined).toContain("六神");
    expect(joined).toContain("卦变");
    expect(joined).toContain("宫");
    expect(joined).toContain("用忌");
    expect(joined).toContain("条文");
  });
});

// ============================================================
// R2：八字格局-大运 / 大运-流年相互作用引擎
// ============================================================

describe("R2 八字相互作用引擎", () => {
  const chart = calculateBazi("1990-06-15 12:00:00", BEIJING_LNG, BEIJING_LAT, TZ, "男", false);
  const scoring = calculateBaziScoring(chart);
  const birthYear = chart.majorLucks[0].startYear - chart.majorLucks[0].age;

  it("格局×大运影响矩阵：每步大运输出完整结构", () => {
    const impacts = analyzeGejuDayunImpact(chart, scoring);
    expect(impacts.length).toBe(scoring.dayunScores.length);
    expect(impacts.length).toBeGreaterThan(0);
    for (const im of impacts) {
      expect(["成格", "引动", "变格", "破格", "无涉"]).toContain(im.gejuAction);
      expect(im.gejuActionDesc.length).toBeGreaterThan(0);
      expect(im.xiJiShift.length).toBeGreaterThan(0);
      expect(im.tenGodTriggers.length).toBeGreaterThan(0);
      expect(im.startAge).toBeLessThan(im.endAge);
      expect(im.score).toBeGreaterThanOrEqual(0);
      expect(im.score).toBeLessThanOrEqual(100);
      expect(["吉", "凶", "平"]).toContain(im.level);
    }
  });

  it("大运×流年相互作用链：结构完整且关系链≥3条", () => {
    const year = birthYear + 30; // 30 岁
    const r = analyzeDayunLiunianInteraction(chart, scoring, year);
    expect(r).not.toBeNull();
    expect(r!.age).toBe(30);
    expect(r!.liunianGanZhi.length).toBe(2);
    expect(r!.dayunGanZhi.length).toBe(2);
    expect(r!.relChain.length).toBeGreaterThanOrEqual(3);
    expect(r!.gejuImpact.length).toBeGreaterThan(0);
    expect(Array.isArray(r!.shenshaActive)).toBe(true);
    expect(Array.isArray(r!.eventTypes)).toBe(true);
    expect(r!.eventDesc.length).toBeGreaterThan(0);
    expect(r!.score).toBeGreaterThanOrEqual(0);
    expect(r!.score).toBeLessThanOrEqual(100);
    expect(["吉", "凶", "平"]).toContain(r!.level);
  });

  it("逐流年交互：全量序列与年龄范围一致（无大运年份返回 null）", () => {
    const all = analyzeAllDayunLiunian(chart, scoring, [birthYear, birthYear + 30]);
    // 起运前（出生~起运岁）无大运 → 不产出；其余年份均产出
    expect(all.length).toBeGreaterThan(0);
    expect(all.length).toBeLessThanOrEqual(31);
    for (const r of all) {
      expect(r.year).toBeGreaterThanOrEqual(birthYear);
      expect(r.age).toBeGreaterThanOrEqual(1);
      expect(r.age).toBeLessThanOrEqual(30);
    }
  });

  it("越界年份与跨大运边界不抛异常", () => {
    expect(() => analyzeDayunLiunianInteraction(chart, scoring, birthYear + 150)).not.toThrow();
    expect(() => analyzeDayunLiunianInteraction(chart, scoring, birthYear - 50)).not.toThrow();
    const lastDy = scoring.dayunScores[scoring.dayunScores.length - 1];
    const edgeYear = birthYear + lastDy.endAge;
    const r = analyzeDayunLiunianInteraction(chart, scoring, edgeYear);
    // 边界年份要么命中最后一步大运，要么返回 null，不得抛错
    expect(r === null || r.age === lastDy.endAge).toBe(true);
  });
});
