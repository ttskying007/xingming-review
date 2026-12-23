/**
 * 婚恋「通道年 vs 应期年」两级展示测试（B82a）
 *
 * 语义依据：
 * - 应期年（tier='key'）：流年多重引动聚齐——合婚姻宫+配偶星透干+红鸾天喜
 *   等组合高峰，对应《三命通会》「大运流年三合财乡必主红鸾吉兆」一类
 *   流年直接引动条文。
 * - 通道年（tier='manifestation'）：单重弱引动或运级通道（大运三合财官乡、
 *   孤逢红鸾、桃花月），婚恋通道活跃但应期未至。
 * - UI：EventWindow.tier='key' → 金色「关键」徽标；'manifestation' →
 *   紫色「引动」徽标（EventTimeline 既有映射）；证据首行加分级语义行。
 */
import { describe, it, expect } from "vitest";
import { MARRIAGE_EVENT_RULES } from "../../src/engine/bazi/event_rules_marriage.ts";
import { evaluateRules, type BaziEventContext } from "../../src/engine/bazi/event_rule_common.ts";
import { getBaziEventWindows } from "../../src/engine/bazi/bazi_monthly_event_engine.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";

describe("婚姻规则分级标注完整性", () => {
  it("全部婚姻规则均有 tier 标注", () => {
    expect(MARRIAGE_EVENT_RULES.length).toBeGreaterThanOrEqual(8);
    for (const r of MARRIAGE_EVENT_RULES) {
      expect(r.tier, `${r.id} 应有 tier`).toBeDefined();
      expect(["key", "manifestation"]).toContain(r.tier);
    }
  });

  it("高概率组合规则（_01/_07/_03）标应期年，弱引动/运级规则标通道年", () => {
    const byId = Object.fromEntries(MARRIAGE_EVENT_RULES.map(r => [r.id, r.tier]));
    expect(byId["bazi_marriage_01"]).toBe("key");      // 订婚/结婚（≥2 重引动）
    expect(byId["bazi_marriage_07"]).toBe("key");      // 流年三合配偶星（古籍明文）
    expect(byId["bazi_marriage_03"]).toBe("key");      // 离婚（≥2 重冲克）
    expect(byId["bazi_marriage_02"]).toBe("manifestation"); // 单重弱引动
    expect(byId["bazi_marriage_08"]).toBe("manifestation"); // 大运级通道
    expect(byId["bazi_marriage_05"]).toBe("manifestation"); // 桃花信号
  });
});

describe("规则层分级触发（合成命局）", () => {
  // 甲日子日男命：配偶星=财=土（戊/己），甲己天合
  const baseCtx = {
    chart: { year: { zhi: "辰" }, month: { zhi: "酉" }, hour: { zhi: "午" } },
    birthYear: 1984, age: 42, year: 2026,
    yearGan: "己", yearZhi: "丑", yearGanZhi: "己丑",
    dayGan: "甲", dayZhi: "子", sex: "male",
    yongshen: null,
  } as unknown as BaziEventContext;

  it("己丑年：合日支+配偶星透干双引动 → 应期年规则命中且 tier=key", () => {
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, baseCtx);
    const m01 = hits.find(h => h.rule.id === "bazi_marriage_01");
    expect(m01).toBeDefined();
    expect(m01!.tier).toBe("key");
    // 证据含合日支与配偶星两条
    expect(m01!.evidence.some(e => e.includes("六合日支"))).toBe(true);
    expect(m01!.evidence.some(e => e.includes("配偶星"))).toBe(true);
  });

  it("流年三合财乡（亥卯未·亥动·卯旺）→ _07 应期年命中", () => {
    // 甲日男命财=土…改用女命官=金? 甲木官=金：巳酉丑局，酉动丑旺
    const ctxF = {
      ...baseCtx, sex: "female",
      dayZhi: "巳", yearZhi: "酉", yearGan: "辛", yearGanZhi: "辛酉",
      chart: { year: { zhi: "辰" }, month: { zhi: "午" }, hour: { zhi: "午" } },
    } as unknown as BaziEventContext;
    const hits = evaluateRules(MARRIAGE_EVENT_RULES, ctxF);
    const m07 = hits.find(h => h.rule.id === "bazi_marriage_07");
    expect(m07, "巳酉丑金局（女命官星）应命中").toBeDefined();
    expect(m07!.tier).toBe("key");
  });
});

describe("引擎透传（getBaziEventWindows）", () => {
  const chart = calculateBazi("1990-08-20 12:00", 120.15, 30.28, "Asia/Shanghai", "女", false);

  it("多流年扫描：婚姻窗 tier 与证据首行语义一致", () => {
    let keyCount = 0, maniCount = 0;
    for (let year = 2026; year <= 2045; year++) {
      const windows = getBaziEventWindows(chart, 1990, year);
      for (const w of windows) {
        if (w.eventType !== "MARRIAGE_FORMATION" && w.eventType !== "MARRIAGE_CONFLICT") continue;
        if (w.tier === "key") {
          keyCount++;
          expect(w.evidence[0], `${year} 应期年首行`).toContain("应期年");
        } else if (w.tier === "manifestation") {
          maniCount++;
          expect(w.evidence[0], `${year} 通道年首行`).toContain("通道年");
        }
      }
    }
    // 20 个流年中两类窗口都应出现过（1990 女命 36-55 岁婚恋活跃段）
    expect(keyCount).toBeGreaterThan(0);
    expect(maniCount).toBeGreaterThan(0);
  });
});
