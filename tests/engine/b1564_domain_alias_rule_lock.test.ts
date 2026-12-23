/**
 * B1564 领域词→宫名归一化锁（annual_trigger/house_domain 别名域词修复）
 *
 * 背景（B1564 端到端命中审计发现）：conditionSchema.domain 存在领域词写法
 * （财运/财富/健康/婚姻/官运/事业/家庭/父母），而 chart.palaces 键为宫名
 * （财帛/疾厄/夫妻/官禄/田宅/相貌），旧内联归一只处理「子女→男女」，
 * 导致 46+ 条可评分规则结构性永假（端到端零命中）。
 *
 * 修复：rule_executor 新增 DOMAIN_ALIAS + normalizeDomainPalace 统一归一，
 * 替换 11 处内联「子女→男女」。映射依据（原文核实）：
 * - 家庭→田宅：XMSY_VER_123/124/125/153/160 原文均为田宅宫语义
 * - 父母→相貌：果老相貌宫主父母荫庇（star_palace_rules 相貌断语）
 */
import { describe, it, expect } from "vitest";
import { DOMAIN_ALIAS, normalizeDomainPalace, executeRule } from "../../src/engine/rule_executor";
import type { AstroChart, RuleDefinition } from "../../src/engine/types";

function mkChart(palaces: Record<string, { branchPalace?: string; rulerStar?: string; index?: number }>): AstroChart {
  return {
    isDaytime: true,
    mingGongName: "辰",
    shenGongName: "辰",
    ascendantLongitude: 0,
    stars: {},
    palaces,
  } as unknown as AstroChart;
}
const annual = (chart: AstroChart, taiSui: string, year = 1985) =>
  ({ chart, layer: "annual" as const, taiSui, year });
const rule = (conditionSchema: unknown): RuleDefinition =>
  ({ ruleId: "B1564-T", conditionSchema, effectSchema: { scoreDelta: 3, confidenceBase: 0.6 }, canScore: true }) as unknown as RuleDefinition;

describe("B1564 领域词→宫名归一化", () => {
  it("锁1：DOMAIN_ALIAS 覆盖 9 组别名且含既有子女→男女", () => {
    expect(DOMAIN_ALIAS["子女"]).toBe("男女");
    expect(DOMAIN_ALIAS["财运"]).toBe("财帛");
    expect(DOMAIN_ALIAS["财富"]).toBe("财帛");
    expect(DOMAIN_ALIAS["健康"]).toBe("疾厄");
    expect(DOMAIN_ALIAS["婚姻"]).toBe("夫妻");
    expect(DOMAIN_ALIAS["官运"]).toBe("官禄");
    expect(DOMAIN_ALIAS["事业"]).toBe("官禄");
    expect(DOMAIN_ALIAS["家庭"]).toBe("田宅");
    expect(DOMAIN_ALIAS["父母"]).toBe("相貌");
  });

  it("锁2：normalizeDomainPalace 单值/管道复合/空值/合法宫名透传", () => {
    expect(normalizeDomainPalace("财运")).toBe("财帛");
    expect(normalizeDomainPalace("命宫|官禄")).toBe("命宫|官禄");
    expect(normalizeDomainPalace("健康|财运")).toBe("疾厄|财帛");
    expect(normalizeDomainPalace(undefined)).toBe("");
    expect(normalizeDomainPalace("")).toBe("");
    expect(normalizeDomainPalace("疾厄")).toBe("疾厄");
  });

  it("锁3：tai_sui_in_domain 领域词「财运」可命中（修复前永假）", () => {
    // 修复前：palaces["财运"] 不存在 → palBranch undefined → 永假
    const chart = mkChart({ "财帛": { branchPalace: "丑" } });
    const node = executeRule(rule({ type: "annual_trigger", domain: "财运", check: "tai_sui_in_domain" }), annual(chart, "丑"));
    expect(node).not.toBeNull();
    expect(node!.computedFacts.join()).toContain("财帛");
    // 合法宫名行为不变：未命中时仍 null
    const node2 = executeRule(rule({ type: "annual_trigger", domain: "财帛", check: "tai_sui_in_domain" }), annual(chart, "子"));
    expect(node2).toBeNull();
  });

  it("锁4：tai_sui_in_domain「父母」→相貌宫可命中（原文核实映射）", () => {
    const chart = mkChart({ "相貌": { branchPalace: "戌" } });
    const node = executeRule(rule({ type: "annual_trigger", domain: "父母", check: "tai_sui_in_domain" }), annual(chart, "戌"));
    expect(node).not.toBeNull();
  });

  it("锁5：house_domain「健康」→疾厄 star_in_domain 可命中", () => {
    const chart = {
      isDaytime: true, mingGongName: "辰", shenGongName: "辰", ascendantLongitude: 0,
      stars: { 火星: { derivedHouse: "疾厄" } },
      palaces: { "疾厄": { branchPalace: "卯" } },
    } as unknown as AstroChart;
    const node = executeRule(rule({ type: "house_domain", domain: "健康", check: "star_in_domain", star: "火星" }), { chart, layer: "natal" });
    expect(node).not.toBeNull();
  });

  it("锁6：既有「子女→男女」语义在归一化后保持", () => {
    const chart = mkChart({ "男女": { branchPalace: "寅" } });
    const node = executeRule(rule({ type: "annual_trigger", domain: "子女", check: "tai_sui_in_domain" }), annual(chart, "寅"));
    expect(node).not.toBeNull();
    expect(node!.computedFacts.join()).toContain("男女");
  });
});
