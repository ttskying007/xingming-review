/**
 * 八字六亲事件规则测试（目标一「六亲与事件对应」补全）
 *
 * 古籍依据：
 * - 《渊海子平》论六亲：年柱祖辈父母位、月柱兄弟宫、时柱子女宫
 * - 《三命通会》：正印为母、男命偏财为父、比劫为兄弟、食伤为子女
 *
 * 背景：2026-09 审计发现六亲仅静态命局分析（bazi_liuqin_deep.ts），
 * 无流年事件触发规则——本测试锁定新增 KINSHIP_EVENT_RULES。
 */
import { describe, it, expect } from "vitest";
import { evaluateRules } from "../../src/engine/bazi/event_rule_common.ts";
import { KINSHIP_EVENT_RULES } from "../../src/engine/bazi/event_rules_kinship.ts";
import { getBaziEventWindows } from "../../src/engine/bazi/bazi_monthly_event_engine.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";

function makeCtx(overrides: Record<string, unknown> = {}) {
  return {
    chart: {
      year: { gan: "甲", zhi: "子" },
      month: { gan: "丙", zhi: "寅" },
      day: { gan: "庚", zhi: "午" },
      hour: { gan: "戊", zhi: "戌" },
    },
    birthYear: 1984, age: 42, year: 2026,
    yearGan: "壬", yearZhi: "午", yearGanZhi: "壬午",
    dayGan: "庚", dayZhi: "午", sex: "male",
    yongshen: null,
    ...overrides,
  } as any;
}

describe("六亲规则表完整性", () => {
  it("8 条规则含父母/兄弟/子女三类事件", () => {
    expect(KINSHIP_EVENT_RULES.length).toBeGreaterThanOrEqual(8);
    const types = new Set(KINSHIP_EVENT_RULES.map((r) => r.eventType));
    expect(types.has("PARENT_EVENT")).toBe(true);
    expect(types.has("SIBLING_EVENT")).toBe(true);
    expect(types.has("CHILD_RISK")).toBe(true);
    expect(types.has("BIRTH_SIGNAL")).toBe(true);
    for (const r of KINSHIP_EVENT_RULES) {
      const src = r.source || "";
      expect(src.includes("渊海子平") || src.includes("三命通会"), `${r.id} 应可溯源古籍`).toBe(true);
      expect(typeof r.check).toBe("function");
    }
  });
});

describe("六亲宫位冲触发", () => {
  it("流年冲年柱（父母宫）→ PARENT_EVENT", () => {
    // 年支子，流年支午：子午冲
    const ctx = makeCtx({ yearZhi: "午" });
    const hits = evaluateRules(KINSHIP_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_kinship_01")).toBe(true);
  });

  it("流年冲月柱（兄弟宫）→ SIBLING_EVENT", () => {
    // 月支寅，流年支申：寅申冲
    const ctx = makeCtx({ yearZhi: "申" });
    const hits = evaluateRules(KINSHIP_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_kinship_04")).toBe(true);
  });

  it("流年冲时柱（子女宫）→ CHILD_RISK", () => {
    // 时支戌，流年支辰：辰戌冲
    const ctx = makeCtx({ yearZhi: "辰" });
    const hits = evaluateRules(KINSHIP_EVENT_RULES, ctx);
    expect(hits.some((h) => h.rule.id === "bazi_kinship_06")).toBe(true);
  });

  it("流年不冲任何宫位时六亲宫冲规则均不触发", () => {
    // 年子月寅日午时戌，流年支未：子未害/寅未? 未不与子寅午戌六冲
    const ctx = makeCtx({ yearZhi: "未" });
    const hits = evaluateRules(KINSHIP_EVENT_RULES, ctx);
    expect(hits.some((h) => ["bazi_kinship_01", "bazi_kinship_04", "bazi_kinship_06"].includes(h.rule.id))).toBe(false);
  });
});

describe("引擎接入（getBaziEventWindows 含六亲事件）", () => {
  const chart = calculateBazi("1990-08-20 12:00", 120.15, 30.28, "Asia/Shanghai", "女", false);

  it("20 年扫描中出现六亲事件窗口（至少一类）", () => {
    let kinshipCount = 0;
    for (let year = 2026; year <= 2045; year++) {
      const windows = getBaziEventWindows(chart, 1990, year);
      for (const w of windows) {
        if (["PARENT_EVENT", "SIBLING_EVENT", "CHILD_RISK", "BIRTH_SIGNAL"].includes(w.eventType)) {
          kinshipCount++;
          expect(w.systemDetails.length).toBeGreaterThan(0);
          expect(w.condition.length).toBeGreaterThan(0);
        }
      }
    }
    expect(kinshipCount).toBeGreaterThan(0);
  });
});
