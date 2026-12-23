/**
 * B424b — 太岁「日犯岁君」解灾分支对拍测试（bazi_taisui.ts ruleRiFanSuiJun）
 *
 * 权威基准（三源互证）：
 * - 《命理探源》mingli_tanyuan.txt L585
 * - 《三命通会·论太岁》sanming_tonghui.txt L6152
 * - 《渊海子平》yuanhai_ziping.txt L69
 *
 * 原文：「若五行有救，四柱有情，其祸较减。如甲木日主，克戊土太岁，
 * 四柱原有庚申金，或大运中亦有金制伏甲木，使之不敢克犯戊土，谓之
 * 五行有救……如大运与四柱中有一癸字，与戊相合，谓之四柱有情……
 * 若二字具全，凶反为吉；有一字者，凶半；二字具无，凶不能解。」
 *
 * 本用例锁定 B314 遗留「未实现而登记」项：五行有救 / 四柱有情解灾分支。
 * 兼容性：无 chart / 无解灾字时，必须与 B314 行为完全一致（阳干 -15 / 阴干 -8）。
 */
import { describe, it, expect } from "vitest";
import { analyzeTaisui } from "../../src/engine/bazi/bazi_taisui.ts";
import type { PillarData } from "../../src/engine/bazi/bazi_engine.ts";
import type { BaziChart } from "../../src/engine/bazi/bazi_engine.ts";

const day = (gan: string, zhi: string): PillarData => ({ gan, zhi } as PillarData);
const p = (gan: string, zhi: string): PillarData => ({ gan, zhi } as PillarData);
const findRule = (rules: { name: string }[], kw: string) => rules.find(r => r.name.includes(kw));

/** 构造最小 BaziChart：仅天干参与解灾判定，地支填占位 */
const chart = (y: string, m: string, h: string, dayGan: string, dayZhi: string): BaziChart =>
  ({
    year: p(y, "子"),
    month: p(m, "丑"),
    day: p(dayGan, dayZhi),
    hour: p(h, "寅"),
  }) as unknown as BaziChart;

describe("B424b 日犯岁君 · 解灾分支（命理探源 L585）", () => {
  it("二字俱全（有救+有情）→ 凶反为吉，effect 吉、severity +8", () => {
    // 甲木日主克戊土太岁；年干庚（克甲，五行有救）、月干癸（合戊，四柱有情）
    const r = analyzeTaisui(day("甲", "子"), "戊辰", "丙子", chart("庚", "癸", "丙", "甲", "子"));
    const rule = findRule(r.rules, "日犯岁君")!;
    expect(rule).toBeDefined();
    expect(rule.effect).toBe("吉");
    expect(rule.severity).toBe(8);
    expect(rule.condition).toContain("二字俱全");
    expect(rule.source).toContain("凶反为吉");
  });

  it("仅五行有救（庚克甲，无合戊）→ 凶半，阳干 -15 → -7", () => {
    const r = analyzeTaisui(day("甲", "子"), "戊辰", "丙子", chart("庚", "丙", "丁", "甲", "子"));
    const rule = findRule(r.rules, "日犯岁君")!;
    expect(rule.effect).toBe("凶");
    expect(rule.severity).toBe(-7);
    expect(rule.condition).toContain("五行有救");
  });

  it("仅四柱有情（癸合戊，无克甲）→ 凶半，阳干 -15 → -7", () => {
    const r = analyzeTaisui(day("甲", "子"), "戊辰", "丙子", chart("癸", "丙", "丁", "甲", "子"));
    const rule = findRule(r.rules, "日犯岁君")!;
    expect(rule.severity).toBe(-7);
    expect(rule.condition).toContain("四柱有情");
  });

  it("二字俱无 → 凶不能解，保持 B314 原判 -15", () => {
    const r = analyzeTaisui(day("甲", "子"), "戊辰", "丙子", chart("丙", "丁", "戊", "甲", "子"));
    const rule = findRule(r.rules, "日犯岁君")!;
    expect(rule.severity).toBe(-15);
    expect(rule.effect).toBe("凶");
  });

  it("阴干 + 有救 → 凶半，乙日 -8 → -4", () => {
    // 乙木日主克戊土；庚克乙（有救）
    const r = analyzeTaisui(day("乙", "丑"), "戊辰", "丙子", chart("庚", "丙", "丁", "乙", "丑"));
    const rule = findRule(r.rules, "日犯岁君")!;
    expect(rule.severity).toBe(-4);
  });

  it("解灾来自大运天干（无 chart 时仅大运亦可判定）", () => {
    // 甲日克戊，无 chart → 无四柱字；大运干 癸 合戊 → 有情，凶半
    const r = analyzeTaisui(day("甲", "子"), "戊辰", "癸丑");
    const rule = findRule(r.rules, "日犯岁君")!;
    expect(rule.severity).toBe(-7);
    expect(rule.condition).toContain("四柱有情");
  });

  it("回归：不传 chart / 大运无解灾字 → 与 B314 完全一致", () => {
    expect(findRule(analyzeTaisui(day("甲", "子"), "戊辰", "丙子").rules, "日犯岁君")!.severity).toBe(-15);
    expect(findRule(analyzeTaisui(day("乙", "丑"), "戊辰", "丙子").rules, "日犯岁君")!.severity).toBe(-8);
  });
});