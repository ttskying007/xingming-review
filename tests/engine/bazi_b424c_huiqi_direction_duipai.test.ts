/**
 * B424c 晦气合「灾重/灾轻」方向对拍
 *
 * 背景：B314 遗留登记项「晦气合灾轻方向（五合映射对称无法判主动方）」。
 * 语料（《三命通会·论太岁》docs/gj/txt/sanming_tonghui.txt L363）：
 *   「又要分日干合太岁，如甲日己年之例；太岁合日干，如己日甲年之例；
 *     甲合己灾重，己合甲灾轻；岁位近者灾重，远者灾轻。」
 * 佐证《渊海子平》L78：「日干支合太岁干支曰晦，岁运合岁干亦然。」
 *
 * 判定口径：以日干阴阳分方向——
 *   阳干（甲丙戊庚壬）为「日干合太岁」（日干主动就合）→ 灾重 severity -12；
 *   阴干（乙丁己辛癸）为「太岁合日干」（太岁来合日干）→ 灾轻 severity -5。
 *
 * 五合表（对称）：甲↔己、乙↔庚、丙↔辛、丁↔壬、戊↔癸。
 * 注：「岁位近者灾重，远者灾轻」需流年支与日支辰序距离，属神煞叠加层，
 *     本批次不引入，仅在 source 保留原文可追溯。
 */
import { describe, it, expect } from "vitest";
import { analyzeTaisui } from "../../src/engine/bazi/bazi_taisui.ts";
import type { PillarData } from "../../src/engine/bazi/bazi_engine.ts";

const day = (gan: string, zhi: string): PillarData => ({ gan, zhi } as PillarData);
const findRule = (rules: { name: string }[], kw: string) =>
  rules.find(r => r.name.includes(kw));

describe("B424c 晦气合灾重/灾轻方向（五阳干灾重 -12，五阴干灾轻 -5）", () => {
  it("甲日合己年（阳干就合）→ 灾重 -12，condition 标「日干合太岁」，source 含「甲合己灾重」", () => {
    const r = analyzeTaisui(day("甲", "子"), "己巳", "丙子");
    const h = findRule(r.rules, "晦气合");
    expect(h).toBeDefined();
    expect(h!.severity).toBe(-12);
    expect(h!.effect).toBe("凶");
    expect(h!.condition).toContain("日干合太岁");
    expect(h!.condition).toContain("灾重");
    expect(h!.source).toContain("甲合己灾重");
  });

  it("己日合甲年（阴干受合）→ 灾轻 -5，condition 标「太岁合日干」，description 含「灾轻」", () => {
    const r = analyzeTaisui(day("己", "丑"), "甲子", "丙子");
    const h = findRule(r.rules, "晦气合");
    expect(h).toBeDefined();
    expect(h!.severity).toBe(-5);
    expect(h!.condition).toContain("太岁合日干");
    expect(h!.condition).toContain("灾轻");
    expect(h!.description).toContain("灾轻");
  });

  it("乙日合庚年（阴干）→ 灾轻 -5", () => {
    const r = analyzeTaisui(day("乙", "丑"), "庚申", "丙子");
    const h = findRule(r.rules, "晦气合");
    expect(h).toBeDefined();
    expect(h!.severity).toBe(-5);
  });

  it("庚日合乙年（阳干）→ 灾重 -12", () => {
    const r = analyzeTaisui(day("庚", "午"), "乙卯", "丙子");
    const h = findRule(r.rules, "晦气合");
    expect(h).toBeDefined();
    expect(h!.severity).toBe(-12);
  });

  it("戊日合癸年（阳干）→ 灾重 -12；癸日合戊年（阴干）→ 灾轻 -5（五合末对）", () => {
    const heavy = findRule(analyzeTaisui(day("戊", "辰"), "癸亥", "丙子").rules, "晦气合");
    expect(heavy).toBeDefined();
    expect(heavy!.severity).toBe(-12);

    const light = findRule(analyzeTaisui(day("癸", "亥"), "戊辰", "丙子").rules, "晦气合");
    expect(light).toBeDefined();
    expect(light!.severity).toBe(-5);
  });

  it("丙日合辛年 → -12；辛日合丙年 → -5；丁日合壬年 → -5；壬日合丁年 → -12", () => {
    const pairs: [string, string, number][] = [
      ["丙", "辛", -12],
      ["辛", "丙", -5],
      ["丁", "壬", -5],
      ["壬", "丁", -12],
    ];
    for (const [g, lng, sev] of pairs) {
      const h = findRule(analyzeTaisui(day(g, "子"), `${lng}卯`, "丙子").rules, "晦气合");
      expect(h, `${g}日合${lng}年`).toBeDefined();
      expect(h!.severity, `${g}日合${lng}年`).toBe(sev);
    }
  });

  it("非合（甲日逢庚年，甲庚不合金）→ 不触发晦气合", () => {
    const r = analyzeTaisui(day("甲", "子"), "庚申", "丙子");
    expect(findRule(r.rules, "晦气合")).toBeUndefined();
  });
});