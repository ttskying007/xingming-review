/**
 * B424d 真太岁（日年相并）贵贱自动化对拍
 *
 * 背景：B314 遗留登记项「真太岁贵贱自动化」。原 ruleFuYin 仅捕「天干同+地支同」，
 * 固定返回 effect='中'、severity=-4，并以 developer_note 标注贵贱判定未自动化。
 *
 * 语料（《三命通会·论太岁》docs/gj/txt/sanming_tonghui.txt L360）：
 *   「假如甲子生人又见甲子年，谓之真太岁，又名转趾煞。要大运日主与太岁相和相顺，
 *     其年则吉；若值刑冲破害，与太岁互相战克则凶。」
 * 佐证《命理探源》L585：「如甲子日主逢甲子流年，谓之真太岁，又名转趾煞……
 *     惟必须与大运用神协和乃吉，若值刑冲破害则凶，常人主灾讼。」
 *
 * 判定口径：太岁干支即日柱干支（日年相并），以「大运干支 vs 太岁干支」客观化贵贱——
 *   刑冲破害（天干相克 / 地支冲·刑·害·破）→ 凶（灾重）severity -12；
 *   相和相顺（天干五合 / 地支六合）           → 吉（君臣庆会）severity +6；
 *   二者皆无                                  → 中性微凶 severity -4（保留原断语）。
 * 同柱相和优先于战克：五合对五行必相克（合化解克），六合与破/刑有同对（寅亥破、巳申刑），
 *   均以「合」为和解，不重复计为战克。
 * 语料仅给方向未给数值，severity 为工程量化（凶 -12 介于返吟 -9 与天克地冲 -14 之间；吉 +6 保守正向）。
 * 注：「若生时相和为灾稍轻」属时柱维度，另行登记，本批次不引入。
 */
import { describe, it, expect } from "vitest";
import { analyzeTaisui } from "../../src/engine/bazi/bazi_taisui.ts";
import type { PillarData } from "../../src/engine/bazi/bazi_engine.ts";

const day = (gan: string, zhi: string): PillarData => ({ gan, zhi } as PillarData);
const findRule = (rules: { name: string }[], kw: string) =>
  rules.find(r => r.name.includes(kw));

describe("B424d 真太岁贵贱自动化（大运刑冲破害→凶 -12；相和相顺→吉 +6；无涉→中性 -4）", () => {
  it("天干相克：甲子日逢甲子年，大运庚子（庚克甲）→ 凶 -12，condition 含「刑冲破害」", () => {
    const r = analyzeTaisui(day("甲", "子"), "甲子", "庚子");
    const f = findRule(r.rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.effect).toBe("凶");
    expect(f!.severity).toBe(-12);
    expect(f!.condition).toContain("刑冲破害");
    expect(f!.source).toContain("互相战克则凶");
  });

  it("地支六冲：甲子日逢甲子年，大运甲午（子午冲）→ 凶 -12", () => {
    const f = findRule(analyzeTaisui(day("甲", "子"), "甲子", "甲午").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.effect).toBe("凶");
    expect(f!.severity).toBe(-12);
  });

  it("地支三刑：甲子日逢甲子年，大运丁卯（子卯无礼之刑）→ 凶 -12", () => {
    const f = findRule(analyzeTaisui(day("甲", "子"), "甲子", "丁卯").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.severity).toBe(-12);
  });

  it("地支自刑：乙亥日逢乙亥年，大运丁亥（亥亥自刑）→ 凶 -12", () => {
    const f = findRule(analyzeTaisui(day("乙", "亥"), "乙亥", "丁亥").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.severity).toBe(-12);
  });

  it("地支六害：甲子日逢甲子年，大运丁未（子未害）→ 凶 -12", () => {
    const f = findRule(analyzeTaisui(day("甲", "子"), "甲子", "丁未").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.severity).toBe(-12);
  });

  it("地支六破：甲子日逢甲子年，大运丁酉（子酉破）→ 凶 -12", () => {
    const f = findRule(analyzeTaisui(day("甲", "子"), "甲子", "丁酉").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.severity).toBe(-12);
  });

  it("天干五合：甲子日逢甲子年，大运己丑（甲己合）→ 吉 +6，condition 含「相和相顺」", () => {
    const f = findRule(analyzeTaisui(day("甲", "子"), "甲子", "己丑").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.effect).toBe("吉");
    expect(f!.severity).toBe(6);
    expect(f!.condition).toContain("相和相顺");
    expect(f!.source).toContain("相和相顺其年则吉");
  });

  it("地支六合：甲子日逢甲子年，大运乙丑（子丑六合）→ 吉 +6", () => {
    const f = findRule(analyzeTaisui(day("甲", "子"), "甲子", "乙丑").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.effect).toBe("吉");
    expect(f!.severity).toBe(6);
  });

  it("相和优先于同柱战克：甲子日逢甲子年，大运己丑（甲己合且木克土）→ 仍吉 +6，不判凶", () => {
    // 五合对五行必相克（甲木克己土），若无「合化解克」规则会被误判为凶；
    // 本用例锁定该语义：同柱天干五合 → 和解，不重复计为战克。
    const f = findRule(analyzeTaisui(day("甲", "子"), "甲子", "己丑").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.effect).toBe("吉");
    expect(f!.severity).toBe(6);
  });

  it("六合优先于同柱破：乙亥日逢乙亥年，大运丙寅（寅亥六合，亦寅亥破）→ 仍吉 +6，不判凶", () => {
    const f = findRule(analyzeTaisui(day("乙", "亥"), "乙亥", "丙寅").rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.effect).toBe("吉");
    expect(f!.severity).toBe(6);
  });

  it("无涉（向后兼容）：甲子日逢甲子年，大运丙寅 → 中性微凶 -4（B314 既有断言不变）", () => {
    const r = analyzeTaisui(day("甲", "子"), "甲子", "丙寅");
    const f = findRule(r.rules, "真太岁");
    expect(f).toBeDefined();
    expect(f!.effect).toBe("中");
    expect(f!.severity).toBe(-4);
    expect(f!.source).toContain("日年相并");
  });

  it("非日年相并：甲子日逢丙子年（仅支同）→ 不触发真太岁", () => {
    const f = findRule(analyzeTaisui(day("甲", "子"), "丙子", "庚子").rules, "真太岁");
    expect(f).toBeUndefined();
  });
});