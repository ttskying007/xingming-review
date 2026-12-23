/**
 * 自刑误报修正测试（B88 回验）
 *
 * 背景：案例 A 2024 甲辰年（日支辰），bazi_marriage_04 的 isSanXing 把
 * 「辰辰自刑」判为相刑，误输出 MARRIAGE_CONFLICT。真值 2024 为结婚年。
 *
 * 古籍依据：《三命通会》三刑（寅巳申/丑戌未/子卯）与自刑（辰午酉亥）分列；
 * 自刑义弱，不应单独作为婚姻冲突触发。
 * 修正：isSanXingHetero（排除自刑）用于婚姻冲突判定。
 */
import { describe, it, expect } from "vitest";
import { isSanXing, isSanXingHetero } from "../../src/engine/bazi/event_rule_common.ts";
import { evaluateRules } from "../../src/engine/bazi/event_rule_common.ts";
import { MARRIAGE_EVENT_RULES } from "../../src/engine/bazi/event_rules_marriage.ts";

describe("isSanXingHetero（异支三刑，排除自刑）", () => {
  it("异支三刑仍判定（寅巳/丑戌/子卯）", () => {
    expect(isSanXingHetero("寅", "巳")).toBe(true);
    expect(isSanXingHetero("丑", "戌")).toBe(true);
    expect(isSanXingHetero("子", "卯")).toBe(true);
  });

  it("自刑（辰辰/午午/酉酉/亥亥）被排除", () => {
    expect(isSanXing("辰", "辰")).toBe(true); // 原表含自刑
    expect(isSanXingHetero("辰", "辰")).toBe(false); // 异支判定排除
    expect(isSanXingHetero("午", "午")).toBe(false);
    expect(isSanXingHetero("酉", "酉")).toBe(false);
    expect(isSanXingHetero("亥", "亥")).toBe(false);
  });
});

describe("婚姻冲突规则不再被自刑触发（B88 回归锚点）", () => {
  function makeCtx(yearZhi: string, dayZhi: string) {
    return {
      chart: { year: { zhi: "辰" }, month: { zhi: "午" }, hour: { zhi: "申" } },
      birthYear: 1984, age: 41, year: 2024,
      yearGan: "甲", yearZhi, yearGanZhi: `甲${yearZhi}`,
      dayGan: "庚", dayZhi, sex: "male",
      yongshen: null,
    } as any;
  }

  it("2024 甲辰年日支辰（辰辰自刑）不再触发 bazi_marriage_04", () => {
    const ctx = makeCtx("辰", "辰");
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_marriage_04")).toBe(false);
  });

  it("异支相刑（流年巳 vs 日支寅）仍触发 bazi_marriage_04", () => {
    const ctx = makeCtx("巳", "寅");
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_marriage_04")).toBe(true);
  });

  it("六害仍触发婚姻冲突（子未害）", () => {
    const ctx = makeCtx("未", "子");
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_marriage_04")).toBe(true);
  });
});
