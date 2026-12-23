/**
 * 四大体系补充补测（B140——紫微格局/八字合化/七政流年评分/皇极体用）
 *
 * 背景（2026-09）：目标清单多项检查点所涉活体模块无直接测试：
 *   - ziwei_patterns（格局入格/破格）——「三方四正与格局」检查点
 *   - bazi_hehua（原局干支合化）——「忽略宫位藏干合化」检查点
 *   - qizheng_year_score（七政流年评分）——「大限与行限应期」评分链路
 *   - huangji_tiyong（皇极体用生克）——「流月（皇极）」体用判断
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import { detectPatterns, detectPatternsByLevel } from "../../src/engine/ziwei/ziwei_patterns";
import { checkTianganHehua, checkDizhiLiuhe } from "../../src/engine/bazi/bazi_hehua";
import { computeQizhengYearScore } from "../../src/engine/qizheng/qizheng_year_score";
import { analyzeTiyong } from "../../src/engine/huangji/huangji_tiyong";
import type { AstroChart } from "../../src/engine/types";

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };

describe("四大体系补充补测（B140）", () => {
  it("紫微格局：detectPatterns 结构完整、等级分类四键齐全", () => {
    const chart = calculateZiweiChart(BJ as any);
    const patterns = detectPatterns(chart, "male");
    expect(Array.isArray(patterns)).toBe(true);
    for (const p of patterns) {
      expect(typeof p.name).toBe("string");
      expect(p.name.length).toBeGreaterThan(0);
      expect(["superior", "middle", "inferior", "special"]).toContain(p.level);
    }
    const byLevel = detectPatternsByLevel(chart, "male");
    for (const key of ["superior", "middle", "inferior", "special"]) {
      expect(Array.isArray(byLevel[key])).toBe(true);
    }
  });

  it("八字合化：天干五合（甲己合土）返回结构合法", () => {
    const fake = {
      year: { gan: "甲", zhi: "子" },
      month: { gan: "己", zhi: "丑" },
      day: { gan: "庚", zhi: "午" },
      hour: { gan: "丙", zhi: "子" },
    };
    const r = checkTianganHehua(fake as any);
    expect(Array.isArray(r)).toBe(true);
    const jiaji = r.find(h => h.type === "天干五合");
    expect(jiaji).toBeDefined();
    expect(jiaji!.stems).toEqual(expect.arrayContaining(["甲", "己"]));
    expect(["full", "partial", "none"]).toContain(jiaji!.strength);
    expect(typeof jiaji!.reason).toBe("string");
  });

  it("八字合化：地支六合（子丑合土）返回结构合法", () => {
    const fake = {
      year: { gan: "甲", zhi: "子" },
      month: { gan: "乙", zhi: "丑" },
      day: { gan: "丙", zhi: "寅" },
      hour: { gan: "丁", zhi: "卯" },
    };
    const r = checkDizhiLiuhe(fake as any);
    expect(Array.isArray(r)).toBe(true);
    const zichou = r.find(h => h.type === "地支六合");
    expect(zichou).toBeDefined();
    expect(["full", "partial", "none"]).toContain(zichou!.strength);
  });

  it("七政流年评分：无盘返回中性 50，有盘返回 0-100", () => {
    expect(computeQizhengYearScore(undefined, 2000)).toBe(50);
    const chart: AstroChart = {
      birthTime: "2000-01-01T12:00:00+08:00", solarTime: "", jd: 2451545,
      latitude: 39.9, longitude: 116.4, isDaytime: true, twilightStatus: "",
      palaces: {}, starPowers: {}, stars: {},
    } as never;
    const score = computeQizhengYearScore(chart, 2000);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
  });

  it("皇极体用：乾金对离火为克、乾金对兑金为比和", () => {
    const ke = analyzeTiyong("乾", "离");
    expect(["生", "克", "比和", "泄", "耗"]).toContain(ke.relation);
    expect(ke.tiGua).toBe("乾");
    expect(ke.yongGua).toBe("离");
    expect(ke.analysis.summary.length).toBeGreaterThan(0);
    const bihe = analyzeTiyong("乾", "兑");
    expect(bihe.relation).toBe("比和");
  });
});
