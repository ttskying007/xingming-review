/**
 * 紫微流日/流时命宫起法测试（目标二时间轴补充审计）
 *
 * 口径（2026-09，B96 审计确认）：
 * - 流日命宫 = 流月命宫 + (农历日-1)（从流月命宫起朔日顺数）
 * - 流时命宫 = 流日命宫 + 时辰索引（从流日命宫起子时顺数）
 * 与《紫微斗数全书》流日/流时安法一致（顺数口径）。
 * 现状登记：流日/流时为独立推算工具（ziwei_transit 导出），事件链按年/月层聚合——
 * 符合目标二聚焦（流年/大限/大小限应期）。
 */
import { describe, it, expect } from "vitest";
import { calcLiuriMingGong, calcLiushiMingGong } from "../../src/engine/ziwei/ziwei_transit.ts";
import { makeZiweiChart } from "./fixtures/ziwei_chart_fixture.ts";

describe("流日命宫起法（流月命宫+农历日顺数）", () => {
  const chart = makeZiweiChart();

  it("朔日（初一日）→ 流日命宫=流月命宫", () => {
    const r = calcLiuriMingGong(chart as any, 5, 1);
    expect(r.mingGong).toBe(5);
  });

  it("初十日 → 流日命宫=流月命宫+9", () => {
    const r = calcLiuriMingGong(chart as any, 5, 10);
    expect(r.mingGong).toBe(2); // 5+9=14 → mod12=2
  });

  it("三十日 → 流日命宫=流月命宫+29（mod12）", () => {
    const r = calcLiuriMingGong(chart as any, 5, 30);
    expect(r.mingGong).toBe(10); // 5+29=34 → mod12=10
  });

  it("level 标 liuri 且含地支", () => {
    const r = calcLiuriMingGong(chart as any, 5, 1);
    expect(r.level).toBe("liuri");
    expect(r.dizhi.length).toBeGreaterThan(0);
  });
});

describe("流时命宫起法（流日命宫+时辰顺数）", () => {
  const chart = makeZiweiChart();

  it("子时（0）→ 流时命宫=流日命宫", () => {
    const r = calcLiushiMingGong(chart as any, 5, 0);
    expect(r.mingGong).toBe(5);
  });

  it("午时（6）→ 流时命宫=流日命宫+6", () => {
    const r = calcLiushiMingGong(chart as any, 5, 6);
    expect(r.mingGong).toBe(11);
  });

  it("亥时（11）→ 流时命宫=流日命宫+11（mod12）", () => {
    const r = calcLiushiMingGong(chart as any, 5, 11);
    expect(r.mingGong).toBe(4);
  });

  it("level 标 liushi", () => {
    const r = calcLiushiMingGong(chart as any, 5, 3);
    expect(r.level).toBe("liushi");
  });
});
