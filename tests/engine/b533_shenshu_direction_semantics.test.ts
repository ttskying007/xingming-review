/**
 * B533 守门：神数系（铁板/邵子/皇极/大定）事件概率方向语义对齐（P1 修复，
 * B531 七政 / B532 紫微同病次批）。四通道原始概率（base 0.26-0.5 × 置信/判级
 * 因子）全落低带（探针实测吉向占比 0-6%），被融合层方向轴编码为凶向。
 * 修复：EventWindow 出口按 NEGATIVE_EVENTS 方向映射（event_engine_shared.
 * toDirectionalProbability）：吉向 p=0.5+p_raw×0.45、凶向 p=0.5−p_raw×0.45。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";

const NEG = new Set(["WEALTH_LOSS", "CAREER_BLOCK", "MARRIAGE_CONFLICT", "HEALTH_EVENT", "LEGAL_CONFLICT", "PARENT_EVENT"]); // B1125

const SHENSU_SYSTEMS = ["tieban", "shaozi", "huangji", "dading"] as const;

describe("B533 神数系方向语义对齐", () => {
  it("端到端：四神数正事件 >0.5（吉向），NEGATIVE_EVENTS 负事件 <0.5（凶向）", () => {
    // 两命例合并采样，保证四系各有窗产出
    const r1 = compileFullReport("1984-06-15T12:00:00", 114.3, 30.6, {}, "Asia/Shanghai", "男");
    const r2 = compileFullReport("1991-07-19 14:00:00", 116.4, 39.9, {}, "Asia/Shanghai", "女");
    const events = [
      ...collectReportEventWindows(r1).flatMap((e) => e.events),
      ...collectReportEventWindows(r2).flatMap((e) => e.events),
    ];
    for (const sys of SHENSU_SYSTEMS) {
      const evts = events.filter((e) => e.systemDetails?.some((d) => d.system === sys));
      expect(evts.length, `${sys} 应有事件窗产出`).toBeGreaterThan(0);
      for (const e of evts) {
        if (NEG.has(e.eventType)) {
          expect(e.probability, `${sys}/${e.eventType} 负事件应 <0.5`).toBeLessThan(0.5);
        } else {
          expect(e.probability, `${sys}/${e.eventType} 正事件应 >0.5`).toBeGreaterThan(0.5);
        }
      }
    }
  }, 300_000); // compileFullReport ×2 全量并发下超 30s 默认超时（B531/B532 同源教训）
});
