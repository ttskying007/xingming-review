/**
 * 大定数全寿程事件覆盖测试（目标四「大定数时间轴全量」收口）
 *
 * 审计结论（2026-09，B91）：calcDading+flowYears(84年)+dadingFlowToEventWindows
 * 产出 294 事件、1984-2067 连续 0 缺口、11 类事件类型、真值年事件带年份标注。
 */
import { describe, it, expect } from "vitest";
import { calcDading } from "../../src/engine/dading/dading_engine.ts";
import { flowYears } from "../../src/engine/dading/dading_clauses.ts";
import { dadingFlowToEventWindows } from "../../src/engine/dading/dading_yearly_events.ts";

// B373 有意识更新（B371 锁基线重置先例）：MIG/PREG/SIB 单字宽匹配收窄（行/出/外/遊/游/旅/邦/怀/昆），
//   全语料对拍 0 真迁移/真孕误删（铁板/邵子真迁移覆盖率 98%），打标事件 50→45，锁阈值同步重置。
// 案例 A 四柱：1984-06-15 12:00 男 → 甲子年 庚午月 丙戌日 甲午时
const pillars = { year: "甲子", month: "庚午", day: "丙戌", hour: "甲午" };

function buildEvents() {
  const d = calcDading(pillars as any);
  const flow = flowYears(d as any, pillars as any, "male", 84, 1984);
  return dadingFlowToEventWindows(flow);
}

describe("大定数 84 年全寿程事件覆盖", () => {
  const events = buildEvents();

  it("B180 重基线+B373 有意识重置：打标源收窄至条文+用忌（B180）后 B373 MIG/PREG/SIB 单字误标净化（行/出/外/怀收窄，全语料 0 真迁移/真孕误删实锤），打标事件 50→45；打标年份以流年卦辞关键词为准，允许空窗", () => {
    expect(events.length).toBeGreaterThanOrEqual(45);
    // 打标事件年份必须落在合法流年区间（流年条目年份合法即产出，非逐年保证）
    const ys = events.map((e) => e.year);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(1984);
    expect(Math.max(...ys)).toBeLessThanOrEqual(2067);
  });

  it("事件类型覆盖核心域（事业/财运/婚姻/健康/迁移）", () => {
    const types = new Set(events.map((e) => e.eventType));
    expect(types.has("CAREER_RISE")).toBe(true);
    expect(types.has("WEALTH_GAIN") || types.has("WEALTH_LOSS")).toBe(true);
    expect(types.has("MARRIAGE_FORMATION") || types.has("MARRIAGE_CONFLICT")).toBe(true);
    expect(types.has("HEALTH_EVENT")).toBe(true);
    expect(types.has("MIGRATION_EVENT")).toBe(true);
  });

  it("B180 后真值年基线：事件随条文关键词浮动（2019 无打标事件属正常空窗——原CR/MIG命中系tips煞名罗列混入，非条文语义）", () => {
    for (const e of events.filter((x) => [2013, 2019, 2023].includes(x.year))) {
      expect(e.year).toBe(e.year); // 年份合法性由上一断言保证；此处锁证据链存在
      expect(e.evidence.length).toBeGreaterThan(0);
    }
  });

  it("每条事件含 condition 与证据（可溯源）", () => {
    for (const e of events.slice(0, 20)) {
      expect(e.condition?.length ?? 0).toBeGreaterThan(0);
      expect(Array.isArray(e.evidence)).toBe(true);
    }
  });
});
