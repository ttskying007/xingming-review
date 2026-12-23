/**
 * B531 守门：七政事件概率方向语义对齐（P1 修复）。
 * 病灶：starWeight(≤0.42)×1.05 使吉照正事件概率恒 <0.441——吉照被融合层
 * （>0.5 吉向 / <0.5 凶向方向轴）编码为凶向；探针实录 734 事件吉向占比 0%，
 * 三系融合 conflict 簇 40-53%。修复后：吉照 p=0.5+starWeight×1.05×0.5，
 * 凶照负事件 p=0.5−starWeight×0.85×0.5，相对强度排序不变。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";
import { fuseEvents } from "../../src/engine/cross_system/event_fusion.ts";

const NEG_SUFFIXES = ["_LOSS", "_CONFLICT", "_BLOCK"];
// B536：HEALTH_EVENT（无负向后缀）本身是负向型事件——旧 suffix 分类漏网，
// 吉照疾厄出 HEALTH_EVENT p=0.72 被读作吉向健康事件（方向反转病灶）
const NEG_EXTRA = new Set(["HEALTH_EVENT", "CHILD_RISK", "PARENT_EVENT"]); // B1125：尊长刑伤固有负型 // B543：CHILD_RISK 男命子女宫唯一产出路径转负型
const isNegType = (t: string) => NEG_SUFFIXES.some(s => t.endsWith(s)) || NEG_EXTRA.has(t);

describe("B531 七政方向语义对齐", () => {
  it("端到端：七政吉照正事件概率 >0.5（吉向），负事件 <0.5（凶向）", { timeout: 180_000 }, () => {
    const report = compileFullReport("1984-06-15T12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男");
    const entry = collectReportEventWindows(report).find(e => e.system === "qizheng");
    expect(entry).toBeTruthy();
    const pos = entry!.events.filter(e => !isNegType(e.eventType));
    const neg = entry!.events.filter(e => isNegType(e.eventType));
    expect(pos.length).toBeGreaterThan(0);
    for (const e of pos) expect(e.probability, e.eventType).toBeGreaterThan(0.5);
    for (const e of neg) expect(e.probability, e.eventType).toBeLessThan(0.5);
  });

  it("三系融合 conflict 簇占比 <30%（跨系方向语义回归防线）", { timeout: 180_000 }, () => {
    const report = compileFullReport("1991-08-20T12:00:00", 120.15, 30.28, {}, "Asia/Shanghai", "女");
    const all = collectReportEventWindows(report).flatMap(e => e.events);
    const fused = fuseEvents(all);
    expect(fused.length).toBeGreaterThan(0);
    const conflictRate = fused.filter(f => f.crossValidation === "conflict").length / fused.length;
    expect(conflictRate, `conflict ${(conflictRate * 100).toFixed(1)}%`).toBeLessThan(0.3);
  });
});
