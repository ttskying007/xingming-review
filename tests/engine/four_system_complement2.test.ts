/**
 * 体系补测第三批（B141——紫微庙旺评分/自化模块/纳音/皇极卦变）
 *
 * 背景（2026-09）：目标清单检查点所涉活体模块无直接测试：
 *   - ziwei_scoring（星曜庙旺利陷评分，6 消费）——「庙旺利陷与亮度」检查点
 *   - ziwei_zihua（自化检测模块，5 消费）——「四化自化」检查点（与 flying_star
 *     自化判定互补，此为独立模块）
 *   - bazi_nayin（纳音，5 消费）——「纳音」引用已核（B135），逻辑未测
 *   - huangji_gua_bian（皇极卦变，3 消费）——「流月（皇极）」卦变判断
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import {
  calculatePalaceScore, calculateOverallScore, getScoreLevel,
} from "../../src/engine/ziwei/ziwei_scoring";
import { detectZiHua, getZiHuaSummary, getHighSeverityZiHua } from "../../src/engine/ziwei/ziwei_zihua";
import { getNayin, getNayinElement, getAllNayin, analyzeNayin } from "../../src/engine/bazi/bazi_nayin";
import { analyzeGuaBian, verifyAllHexagramCoverage } from "../../src/engine/huangji/huangji_gua_bian";

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };

describe("体系补测第三批（B141）", () => {
  it("紫微庙旺评分：宫位分/总分 0-100、等级合法", () => {
    const chart = calculateZiweiChart(BJ as any);
    for (const p of chart.palaces) {
      const score = calculatePalaceScore(p);
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    }
    const total = calculateOverallScore(chart);
    expect(total).toBeGreaterThanOrEqual(0);
    expect(total).toBeLessThanOrEqual(100);
    const level = getScoreLevel(total);
    expect(level).toBeDefined();
    expect(level.level.length).toBeGreaterThan(0);
    expect(level.description.length).toBeGreaterThan(0);
  });

  it("紫微自化模块：detectZiHua 结构完整、摘要可读、高严重度过滤合法", () => {
    const chart = calculateZiweiChart(BJ as any);
    const results = detectZiHua(chart);
    expect(Array.isArray(results)).toBe(true);
    for (const r of results) {
      expect(typeof r.huaType).toBe("string");
      expect(r.huaType).toMatch(/^[禄权科忌]$/);
      expect(typeof r.description).toBe("string");
    }
    const summary = getZiHuaSummary(results);
    expect(typeof summary).toBe("string");
    const severe = getHighSeverityZiHua(results);
    expect(Array.isArray(severe)).toBe(true);
  });

  it("纳音：六十甲子锚点（甲子海中金/丙寅炉中火/戊辰大林木/庚午路旁土/壬申剑锋金）", () => {
    expect(getNayin("甲子")).toBe("海中金");
    expect(getNayin("丙寅")).toBe("炉中火");
    expect(getNayin("戊辰")).toBe("大林木");
    expect(getNayin("庚午")).toBe("路旁土");
    expect(getNayin("壬申")).toBe("剑锋金");
    expect(getNayinElement("海中金")).toBe("金");
    expect(getNayinElement("炉中火")).toBe("火");
    expect(getNayinElement("大林木")).toBe("木");
    // 全部 60 甲子均有纳音且五行合法
    const all = getAllNayin();
    expect(Object.keys(all)).toHaveLength(60);
    for (const [gz, nayin] of Object.entries(all)) {
      expect(gz.length).toBe(2);
      expect(["金", "木", "水", "火", "土"]).toContain(getNayinElement(nayin));
    }
  });

  it("皇极卦变：全 64 卦覆盖验证通过 + 单卦结构完整", () => {
    const cov = verifyAllHexagramCoverage();
    expect(cov.totalHexagrams).toBe(64);
    expect(Object.keys(cov.coverageMap)).toHaveLength(64);
    for (const v of Object.values(cov.coverageMap)) {
      expect(v).toBeGreaterThanOrEqual(1); // 每卦至少一个变卦结果
    }
    const r = analyzeGuaBian("乾");
    expect(r).toBeDefined();
    expect(r.originalHexagram).toBe("乾");
    // 一爻变 6 + 二爻变 15 + 三爻变 20 + 四爻变 15 + 五爻变 6 + 全变 1 = 63
    expect(r.singleChanges).toHaveLength(6);
    expect(r.doubleChanges).toHaveLength(15);
    expect(r.tripleChanges).toHaveLength(20);
    expect(r.quadChanges).toHaveLength(15);
    expect(r.quintChanges).toHaveLength(6);
    expect(typeof r.fullChange.resultHexagram).toBe("string");
  });
});
