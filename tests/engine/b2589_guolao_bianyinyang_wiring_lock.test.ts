/**
 * B2589 锁：观星要诀「辨阴阳」双晦窗死代码激活（assessGuanxingMifa lunarDay 接线）。
 *
 * 定因：processor_natal.generateAstroChart 调 assessGuanxingMifa 不传 lunarDay，
 *   辨阴阳判定（初一~初五戌亥子丑时 / 廿六~三十酉戌亥子丑时）永不触发（FN）。
 * 修复：generateAstroChart 内 solarToLunar（utils/lunar_calendar 精确历，1857-2100 查表）
 *   取农历日传入；B2587/B2588 已在 checkStarState 明暗层实装同口径双晦窗（评分层），
 *   本批激活的是 B1879 注记层（qizhengMifaNotes）。
 * 口径注：solarToLunarAccurate 将 Date 本地年月日视为北京时间——与八字当地民用历日口径一致。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { generateAstroChart } from "../../src/engine/processor_natal";

const CFG = {
  sourceEdition: "XMSY_V1_GUJI",
  mansionSystem: "CLASSICAL_LIMIT",
  siyuAlgorithm: "GEOCENTRIC_CORRECTED",
} as const;

const bianYinyang = (chart: ReturnType<typeof generateAstroChart>) =>
  ((chart as unknown as { qizhengMifaNotes?: { rule: string }[] }).qizhengMifaNotes ?? []).filter(
    (n) => n.rule === "辨阴阳",
  );

describe("B2589 辨阴阳双晦窗接线（assessGuanxingMifa lunarDay）", () => {
  it("朔窗：初一丑时生→qizhengMifaNotes 含「辨阴阳·日月俱晦」", () => {
    const chart = generateAstroChart("2025-01-29T02:00:00", 116.4, 39.9, CFG as never);
    const hits = bianYinyang(chart);
    expect(hits.length).toBe(1);
    expect(hits[0].verdict).toContain("日月俱晦");
  });

  it("残月窗：廿七夜半（子时）生→触发；初十丑时→不触发（不外溢）", () => {
    // 2025-01-29 朔 → 廿七 = 2025-02-24
    const chart = generateAstroChart("2025-02-24T00:30:00", 116.4, 39.9, CFG as never);
    expect(bianYinyang(chart).length).toBe(1);
    const chart2 = generateAstroChart("2025-02-07T02:00:00", 116.4, 39.9, CFG as never);
    expect(bianYinyang(chart2).length).toBe(0);
  });

  it("源码锚：generateAstroChart 传 lunarDayForMifa + B2589 注释 + solarToLunar import", () => {
    const src = readFileSync(
      fileURLToPath(new URL("../../src/engine/processor_natal.ts", import.meta.url)),
      "utf-8",
    );
    expect(src).toContain("B2589");
    expect(src).toContain("lunarDayForMifa");
    expect(src).toContain('from "./date_selection_engine.ts"');
  });
});
