/**
 * 流年天干五合化神事件规则测试（目标 1「忽略藏干合化」检查点补全）
 *
 * 古籍依据：《三命通会》论合化——天干五合（甲己土/乙庚金/丙辛水/丁壬木/戊癸火），
 * 化神得地支本气则合化成立（简化事件口径，严谨判定仍以 bazi_hehua.ts 为准）。
 *
 * 背景：2026-09 审计发现流年事件链仅用六冲/六合/伏吟表面关系，
 * 无天干五合化神判定——本测试锁定新增 bazi_career_09 规则。
 */
import { describe, it, expect } from "vitest";
import { evaluateRules } from "../../src/engine/bazi/event_rule_common.ts";
import { CAREER_WEALTH_EVENT_RULES } from "../../src/engine/bazi/event_rules_career_wealth.ts";

function makeCtx(overrides: Record<string, unknown> = {}) {
  return {
    chart: { year: { zhi: "辰" }, month: { zhi: "酉" }, hour: { zhi: "午" } },
    birthYear: 1984, age: 42, year: 2026,
    yearGan: "甲", yearZhi: "辰", yearGanZhi: "甲辰",
    dayGan: "己", dayZhi: "子", sex: "male",
    yongshen: null,
    ...overrides,
  } as any;
}

describe("流年合化规则（bazi_career_09）", () => {
  it("甲己五合 + 化神土得地支本气（丑/辰/未/戌）→ 命中", () => {
    // 甲日主？改：日主己，流年甲，甲己合土；流年支辰（土）→ 化神得地
    const ctx = makeCtx({ yearGan: "甲", yearZhi: "辰", dayGan: "己" });
    const hits = evaluateRules(CAREER_WEALTH_EVENT_RULES, ctx);
    const r = hits.find((h) => h.rule.id === "bazi_career_09");
    expect(r, "甲己合土化神辰土得地应命中").toBeDefined();
    expect(r!.evidence.some((e) => e.includes("天干五合"))).toBe(true);
    expect(r!.evidence.some((e) => e.includes("化神"))).toBe(true);
  });

  it("甲己五合但化神不得地（流年支子=水）→ 不命中", () => {
    const ctx = makeCtx({ yearGan: "甲", yearZhi: "子", dayGan: "己" });
    const hits = evaluateRules(CAREER_WEALTH_EVENT_RULES, ctx);
    expect(hits.find((h) => h.rule.id === "bazi_career_09")).toBeUndefined();
  });

  it("乙庚五合 + 化神金得地支本气（申/酉）→ 命中", () => {
    const ctx = makeCtx({ yearGan: "乙", yearZhi: "酉", dayGan: "庚" });
    const hits = evaluateRules(CAREER_WEALTH_EVENT_RULES, ctx);
    const r = hits.find((h) => h.rule.id === "bazi_career_09");
    expect(r).toBeDefined();
  });

  it("无五合关系（甲与丙）→ 不命中", () => {
    const ctx = makeCtx({ yearGan: "甲", yearZhi: "辰", dayGan: "丙" });
    const hits = evaluateRules(CAREER_WEALTH_EVENT_RULES, ctx);
    expect(hits.find((h) => h.rule.id === "bazi_career_09")).toBeUndefined();
  });

  it("规则表含 bazi_career_09 且事件类型为 CAREER_RISE", () => {
    const r = CAREER_WEALTH_EVENT_RULES.find((x) => x.id === "bazi_career_09")!;
    expect(r).toBeDefined();
    expect(r.eventType).toBe("CAREER_RISE");
    expect(r.source).toContain("三命通会");
  });
});
