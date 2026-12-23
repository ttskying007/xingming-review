/**
 * 体系补测第五批（B143——果老经典证据链/紫微宫位飞化/皇极六亲/八字时柱敏感）
 *
 * 背景（2026-09）：目标清单相关活体模块无直接测试：
 *   - qizheng/guolao_classic_link（果老经典证据链，qizheng_year_score 的 ±5 调节源）
 *   - ziwei/ziwei_palace_flying（宫位飞化互涉，4 消费）——「四化飞化路径」检查点
 *   - huangji/huangji_liuqin（皇极六亲，3 消费）
 *   - bazi/bazi_hour_sensitivity（时柱敏感，4 消费）——「日柱/时柱敏感」检查点
 */
import { describe, it, expect } from "vitest";
import { evaluateGuolaoClassics } from "../../src/engine/qizheng/guolao_classic_link";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import { analyzePalaceFlyings, getPalaceFlyingSummary } from "../../src/engine/ziwei/ziwei_palace_flying";
import { analyzeHuangjiLiuqin } from "../../src/engine/huangji/huangji_liuqin";
import { analyzeHourSensitivity } from "../../src/engine/bazi/bazi_hour_sensitivity";
import type { AstroChart } from "../../src/engine/types";

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };

describe("体系补测第五批（B143）", () => {
  it("果老经典证据链：空盘零证据零调节、有特征盘证据结构完整", () => {
    const empty = evaluateGuolaoClassics({} as never);
    expect(empty.evidences).toEqual([]);
    expect(empty.netAdjustment).toBe(0);
    const chart: AstroChart = {
      mingGongName: "子", mingDuRuler: "土星", mingGongRuler: "土星", shenGongRuler: "火星",
    } as never;
    const r = evaluateGuolaoClassics(chart);
    expect(Array.isArray(r.evidences)).toBe(true);
    expect(typeof r.netAdjustment).toBe("number");
    expect(r.features.length).toBeGreaterThan(0);
    for (const e of r.evidences) {
      expect(typeof e.passageId).toBe("string");
      expect(typeof e.scoreDelta).toBe("number");
    }
  });

  it("紫微宫位飞化：分析结构完整、摘要可读", () => {
    const chart = calculateZiweiChart(BJ as any);
    const interactions = analyzePalaceFlyings(chart);
    expect(Array.isArray(interactions)).toBe(true);
    for (const i of interactions) {
      expect(typeof i.palaceA).toBe("string");
      expect(typeof i.palaceB).toBe("string");
      expect(["positive", "negative", "neutral"]).toContain(i.netEffect);
    }
    const summary = getPalaceFlyingSummary(interactions);
    expect(typeof summary).toBe("string");
    expect(summary.length).toBeGreaterThan(0);
  });

  it("皇极六亲：本命卦六亲推断结构完整（5 亲 + 置信度）", () => {
    const r = analyzeHuangjiLiuqin("乾");
    expect(r.natalGua).toBe("乾");
    expect(r.natalElement.length).toBeGreaterThan(0);
    expect(r.liuqin.length).toBe(5);
    for (const item of r.liuqin) {
      expect(typeof item.relation).toBe("string");
      expect(item.confidence).toBeGreaterThanOrEqual(0);
      expect(item.confidence).toBeLessThanOrEqual(1);
    }
    expect(r.overallConfidence).toBeGreaterThanOrEqual(0);
    expect(r.overallConfidence).toBeLessThanOrEqual(1);
    expect(r.summary.length).toBeGreaterThan(0);
  });

  it("八字时柱敏感：12 时辰对比结构完整、各时辰四柱互异", () => {
    // hour 参数为时辰序号 0-11（实现口径，见 B143 登记）
    const r = analyzeHourSensitivity(1984, 12, 10, 4, "男");
    expect(r.birthData.year).toBe(1984);
    expect(r.currentHour).toBeGreaterThanOrEqual(0);
    expect(r.currentHour).toBeLessThanOrEqual(11);
    expect(r.currentPillars.split(" ")).toHaveLength(4);
    expect(r.hourComparisons).toHaveLength(12);
    const pillarSet = new Set(r.hourComparisons.map(hc => hc.pillars));
    expect(pillarSet.size).toBe(12); // 12 时辰四柱全部互异（时辰敏感生效）
    for (const hc of r.hourComparisons) {
      expect(typeof hc.hour).toBe("number");
      expect(hc.hour).toBeGreaterThanOrEqual(0);
      expect(hc.hour).toBeLessThanOrEqual(11);
    }
    // 推荐时辰字段存在（结构完整性）
    expect(r).toHaveProperty("recommendedHour");
  });
});
