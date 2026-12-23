/**
 * B532 守门：紫微事件概率方向语义对齐（P1 修复，同 B531 七政病）。
 * 病灶：ziweiReportToEventWindows 直接透传 maxProbability（baseProb 0.30-0.55
 * 多数 <0.5），被融合层方向轴（>0.5 吉向/<0.5 凶向）编码为凶向；探针实测
 * 紫微吉向占比仅 7-14%。修复：EventWindow 边界按 MALEFIC_SET 方向映射——
 * 吉向 p=0.5+p_raw×0.45、凶向 p=0.5−p_raw×0.45；内部 baseProb 语义不变。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";
import { fuseEvents } from "../../src/engine/cross_system/event_fusion.ts";

const MALEFIC_TYPES = new Set([
  "MARRIAGE_CONFLICT", "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY", "CHILD_RISK",
  "CAREER_BLOCK", "WEALTH_LOSS", "HEALTH_EVENT", "LEGAL_CONFLICT",
  // B1125：PARENT_EVENT 固有负型（尊长刑伤）；B1126 年锚 floor 放宽后
  // 1984 盘父母宫引动窗（0.311 凶向）浮现，本地 NEG 集需同步（b531 同修）
  "PARENT_EVENT",
]);

describe("B532 紫微方向语义对齐", () => {
  it("端到端：紫微正事件 >0.5（吉向），MALEFIC 负事件 <0.5（凶向）", () => {
    const report = compileFullReport("1984-06-15T12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男");
    const entry = collectReportEventWindows(report).find(e => e.system === "ziwei");
    expect(entry).toBeTruthy();
    const pos = entry!.events.filter(e => !MALEFIC_TYPES.has(e.eventType));
    const neg = entry!.events.filter(e => MALEFIC_TYPES.has(e.eventType));
    expect(pos.length).toBeGreaterThan(0);
    for (const e of pos) expect(e.probability, e.eventType).toBeGreaterThan(0.5);
    for (const e of neg) expect(e.probability, e.eventType).toBeLessThan(0.5);
  }, 180_000); // compileFullReport 全量并发下超 30s 默认超时（B531 同源教训）

  it("三系融合 conflict 簇占比 <30%（跨系方向语义回归防线，补 B531 另一命例）", () => {
    const report = compileFullReport("1984-06-15T12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男");
    const all = collectReportEventWindows(report).flatMap(e => e.events);
    const fused = fuseEvents(all);
    expect(fused.length).toBeGreaterThan(0);
    const conflictRate = fused.filter(f => f.crossValidation === "conflict").length / fused.length;
    expect(conflictRate, `conflict ${(conflictRate * 100).toFixed(1)}%`).toBeLessThan(0.3);
  }, 180_000);
});
