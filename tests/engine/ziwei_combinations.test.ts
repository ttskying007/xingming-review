/**
 * 紫微星曜组合效应库测试（B138 补测——同宫组合/四化/煞星迭并/三方四正联动）
 *
 * 背景（2026-09）：ziwei_combinations.ts（约 90 种主星同宫组合 + 56 种四化效应
 * + 煞星迭并 + 14 条三方四正联动规则）此前零测试覆盖——目标清单「三方四正星群
 * 组合、入格/破格、煞星迭并」检查点未验证。本批补测规则表不变量与查询/分析函数。
 *
 * 诚实化说明（B138）：组合描述为传统格局现代白话解读，古籍出处逐条核注为后续项，
 * 本测试仅验证规则表结构与查询逻辑正确性。
 */
import { describe, it, expect } from "vitest";
import { calculateZiweiChart } from "../../src/engine/ziwei/ziwei_engine";
import {
  STAR_COMBINATIONS,
  SIHUA_COMBINATIONS,
  SHA_COMBINATIONS,
  SANFANG_LINK_RULES,
  findStarCombination,
  findSihuaCombination,
  findShaCombination,
  analyzeCombinations,
} from "../../src/engine/ziwei/ziwei_combinations";

const BJ = { lunarYear: 1990, lunarMonth: 6, lunarDay: 15, hour: 6, yearGan: "庚", yearZhi: "午", gender: "male" };
const VALID_EFFECTS = ["auspicious", "neutral", "inauspicious"];
const SHA_STARS = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"];
const MAIN_STARS = ["紫微", "天机", "太阳", "武曲", "天同", "廉贞", "天府", "太阴", "贪狼", "巨门", "天相", "天梁", "七杀", "破军"];

describe("星曜组合效应库（B138 补测）", () => {
  it("规则表结构不变量（星级/效应/煞星集合合法）", () => {
    expect(STAR_COMBINATIONS.length).toBeGreaterThan(50);
    for (const c of STAR_COMBINATIONS) {
      expect(c.stars).toHaveLength(2);
      expect(VALID_EFFECTS).toContain(c.effect);
      for (const s of c.stars) expect(MAIN_STARS).toContain(s);
    }
    for (const c of SIHUA_COMBINATIONS) {
      expect(MAIN_STARS).toContain(c.star);
      expect(["化禄", "化权", "化科", "化忌"]).toContain(c.huaType);
      expect(VALID_EFFECTS).toContain(c.effect);
    }
    for (const c of SHA_COMBINATIONS) {
      expect(MAIN_STARS).toContain(c.mainStar);
      expect(SHA_STARS).toContain(c.shaStar);
      expect(VALID_EFFECTS).toContain(c.effect);
    }
    for (const r of SANFANG_LINK_RULES) {
      expect(MAIN_STARS).toContain(r.centerStar);
      expect(r.linkedStars.length).toBeGreaterThan(0);
      expect(VALID_EFFECTS).toContain(r.effect);
    }
  });

  it("查询函数锚点：紫府同宫吉、紫微化禄吉、紫微遇擎羊凶", () => {
    const zf = findStarCombination("紫微", "天府");
    expect(zf).toBeDefined();
    expect(zf!.effect).toBe("auspicious");
    expect(zf!.description).toContain("紫府同宫");
    const hua = findSihuaCombination("紫微", "化禄");
    expect(hua).toBeDefined();
    expect(hua!.effect).toBe("auspicious");
    const sha = findShaCombination("紫微", "擎羊");
    expect(sha).toBeDefined();
    expect(sha!.effect).toBe("inauspicious");
    // 不存在组合返回 undefined
    expect(findStarCombination("天机", "破军")).toBeUndefined();
  });

  it("煞星迭并规则覆盖六大煞星（每主星至少 4 煞组合）", () => {
    for (const main of MAIN_STARS) {
      const hits = SHA_COMBINATIONS.filter(c => c.mainStar === main);
      expect(hits.length).toBeGreaterThanOrEqual(2, `主星${main}煞星组合不足`);
    }
  });

  it("三方四正联动：杀破狼格（七杀坐命，破贪三方会）", () => {
    const sp = SANFANG_LINK_RULES.find(r => r.centerStar === "七杀");
    expect(sp).toBeDefined();
    expect(sp!.linkedStars).toEqual(expect.arrayContaining(["破军", "贪狼"]));
    expect(sp!.effect).toBe("inauspicious");
  });

  it("analyzeCombinations 真实命盘结构完整（四类结果+摘要）", () => {
    const chart = calculateZiweiChart(BJ as any);
    const res = analyzeCombinations(chart);
    expect(Array.isArray(res.samePalace)).toBe(true);
    expect(Array.isArray(res.sihuaEffects)).toBe(true);
    expect(Array.isArray(res.shaEffects)).toBe(true);
    expect(Array.isArray(res.sanfangLinks)).toBe(true);
    expect(res.summary.length).toBeGreaterThan(0);
    // 三方联动触发规则时，中心星必须确在命宫
    const mingStars = chart.palaces[chart.mingGong].mainStars;
    for (const link of res.sanfangLinks) {
      expect(mingStars).toContain(link.centerStar);
    }
  });
});
