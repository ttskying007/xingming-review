/**
 * 命格×大运×流年格局传导事件规则测试（目标一「多层作用」补全）
 *
 * 古籍依据：《子平真诠》论格局——格局得运而发、逢运而坏则破。
 * 实现：ctx.yearComposite.dayunGejuLayer.gejuAction（成格/引动/破格/变格）
 * 驱动 bazi_career_10（成格升格）与 bazi_career_11（破格受制）。
 *
 * 背景：2026-09 审计发现事件链仅查十神/神煞/冲合，未消费
 * 格局×大运×流年传导链（bazi_year_composite）——本测试锁定接入。
 */
import { describe, it, expect } from "vitest";
import { getBaziEventWindows } from "../../src/engine/bazi/bazi_monthly_event_engine.ts";
import { calculateBazi } from "../../src/engine/bazi/bazi_engine.ts";

// 用真实命例（1990 女命）扫描 20 年，验证格局传导事件出现且事件窗结构合法
const chart = calculateBazi("1990-08-20 12:00", 120.15, 30.28, "Asia/Shanghai", "女", false);

describe("格局传导事件（bazi_career_10/11）", () => {
  it("20 年扫描中出现至少一类格局传导事件（成格或破格）", () => {
    let rise = 0, block = 0;
    let sawCompositeDriven = false;
    for (let year = 2026; year <= 2045; year++) {
      const windows = getBaziEventWindows(chart, 1990, year);
      for (const w of windows) {
        if (w.systemDetails?.some((d) => d.ruleIds?.includes("bazi_career_10"))) {
          rise++;
          sawCompositeDriven = true;
          expect(w.condition).toContain("格局");
        }
        if (w.systemDetails?.some((d) => d.ruleIds?.includes("bazi_career_11"))) {
          block++;
          sawCompositeDriven = true;
          expect(w.condition).toContain("格局");
        }
      }
    }
    expect(sawCompositeDriven).toBe(true);
    expect(rise + block).toBeGreaterThan(0);
  });

  it("成格与破格事件互斥（同一年不同时触发两种格局状态）", () => {
    // 每年大运格局状态唯一（成格/破格/引动/变格/无涉），故同一 id 不会同 year 双出
    for (let year = 2026; year <= 2035; year++) {
      const windows = getBaziEventWindows(chart, 1990, year);
      const ids = windows.flatMap((w) => w.systemDetails?.map((d) => d.ruleIds?.join(",")) ?? []);
      const joined = ids.join(",");
      // 不允许同一年同时含 career_10 与 career_11（同一大运状态不可能既成又破）
      expect(joined.includes("bazi_career_10") && joined.includes("bazi_career_11")).toBe(false);
    }
  });

  it("证据含大运干支与格局名（可溯源）", () => {
    for (let year = 2026; year <= 2045; year++) {
      const windows = getBaziEventWindows(chart, 1990, year);
      for (const w of windows) {
        const d = w.systemDetails?.find((x) => x.ruleIds?.includes("bazi_career_10") || x.ruleIds?.includes("bazi_career_11"));
        if (d) {
          expect(d.basis.join(" ")).toContain("格局");
          expect(d.basis.join(" ")).toContain("大运");
        }
      }
    }
  });
});
