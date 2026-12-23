/**
 * 案例 B 回验修正专项测试（B89）
 *
 * 89a：bazi_marriage_06 桃花月规则——仅「流年冲婚姻宫+桃花月」不再判全年冲突，
 *      需叠加配偶星受制（男比劫夺财/女伤官见官）。《三命通会》论桃花。
 * 89b：bazi_kinship_08 子女星双透（流年干为食伤）即添丁信号，不再强制五合。
 *      《三命通会》论食伤：食伤为子女，透出主添丁。
 */
import { describe, it, expect } from "vitest";
import { evaluateRules } from "../../src/engine/bazi/event_rule_common.ts";
import { MARRIAGE_EVENT_RULES } from "../../src/engine/bazi/event_rules_marriage.ts";
import { KINSHIP_EVENT_RULES } from "../../src/engine/bazi/event_rules_kinship.ts";

function makeCtx(overrides: Record<string, unknown> = {}) {
  return {
    chart: { year: { gan: "辛", zhi: "未" }, month: { gan: "丙", zhi: "申" }, day: { gan: "壬", zhi: "戌" }, hour: { gan: "乙", zhi: "巳" } },
    birthYear: 1991, age: 33, year: 2024,
    yearGan: "甲", yearZhi: "辰", yearGanZhi: "甲辰",
    dayGan: "壬", dayZhi: "戌", sex: "female",
    yongshen: null, month: 3, monthGan: "丙", monthZhi: "卯", monthGanZhi: "丙卯",
    ...overrides,
  } as any;
}

describe("89a 桃花月冲突需配偶星受制（案例B 2024 修正锚点）", () => {
  it("女命 2024：流年冲婚姻宫戌+桃花月卯，但流年干甲=食神非伤官 → 不触发 06", () => {
    const ctx = makeCtx({});
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_marriage_06")).toBe(false);
  });

  it("女命流年伤官+冲婚姻宫+桃花月 → 触发 06", () => {
    const ctx = makeCtx({ yearGan: "乙", yearZhi: "辰", dayGan: "壬", dayZhi: "戌", monthZhi: "卯" });
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_marriage_06")).toBe(true);
  });
});

describe("89b 子女星双透添丁信号（案例B 2024 修正锚点）", () => {
  it("女命壬日 2024：时干伤官透+流年甲食神 → BIRTH_SIGNAL 触发", () => {
    const ctx = makeCtx({});
    const hits = evaluateRules(KINSHIP_EVENT_RULES, ctx);
    const r = hits.find((h) => h.rule.id === "bazi_kinship_08");
    expect(r, "食伤双透应触发添丁信号").toBeDefined();
    expect(r!.evidence.some((e) => e.includes("透出引动") || e.includes("双透加持"))).toBe(true); // B1164 证据词更新
  });

  it("B1164 修正：原局无食伤透干时流年食伤仍触发（源文口径：流年食伤透出即信号，透干门降为证据加持）", () => {
    // 原局四柱无食伤：日主甲，四柱干均非丙/丁（食伤=火）；流年丁=伤官 → 触发
    const ctx = makeCtx({
      chart: { year: { gan: "庚", zhi: "子" }, month: { gan: "壬", zhi: "午" }, day: { gan: "甲", zhi: "辰" }, hour: { gan: "戊", zhi: "申" } },
      dayGan: "甲", yearGan: "丁", yearZhi: "卯", yearGanZhi: "丁卯",
    });
    const hits = evaluateRules(KINSHIP_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_kinship_08")).toBe(true);
  });
});
