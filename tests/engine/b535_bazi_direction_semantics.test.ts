/**
 * B535 守门：八字主轴事件概率方向语义对齐（P1 修复，方向语义四部曲收官批）。
 * 八字规则 baseProbability 0.38-0.72 × 流年调制跨越 0.5 中线，融合层方向轴下
 * 正事件吉向仅 ~57-61%、负事件凶向 ~49-59%（探针实测三命例）。
 * 修复：EventWindow 出口按 NEGATIVE_EVENTS 校正方向符号、强度 |p−0.5| 与
 * 同向相对排序完全保持（event_engine_shared.alignDirectionSign）。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator";
import { alignDirectionSign } from "../../src/engine/common/event_engine_shared.ts";

const NEG = new Set(["WEALTH_LOSS", "CAREER_BLOCK", "MARRIAGE_CONFLICT", "HEALTH_EVENT", "LEGAL_CONFLICT", "PARENT_EVENT" /* B1125 */, "CHILD_RISK"]);

describe("B535 八字主轴方向语义对齐", () => {
  it("符号校正单元：强度保持、方向按事件类型", () => {
    expect(alignDirectionSign("EXAM_CERTIFICATION", 0.42)).toBeCloseTo(0.58); // 正向弱规则抬回吉向
    expect(alignDirectionSign("EXAM_CERTIFICATION", 0.72)).toBeCloseTo(0.72); // 正向强不变
    expect(alignDirectionSign("WEALTH_LOSS", 0.6)).toBeCloseTo(0.4); // 负向 raw>0.5 压回凶向
    expect(alignDirectionSign("HEALTH_EVENT", 0.58)).toBeCloseTo(0.42);
    expect(alignDirectionSign("CHILD_RISK", 0.4)).toBeCloseTo(0.4); // B537：子女宫逢冲（base 0.4 凶向语义）保持凶向，不再反推到 0.6 吉向
    expect(alignDirectionSign("MARRIAGE_FORMATION", 0.5)).toBeCloseTo(0.5); // 中性不动
  });

  it("端到端：三命例八字正事件 >0.5（吉向），NEGATIVE_EVENTS 负事件 <0.5（凶向）", () => {
    const cases: Array<[string, number, number, string]> = [
      ["1984-12-10 10:00:00", 114.3, 30.6, "男"],
      ["1991-07-19 14:00:00", 116.4, 39.9, "女"],
      ["1984-06-15T12:00:00", 114.3, 30.6, "男"],
    ];
    for (const [dt, lon, lat, sex] of cases) {
      const r = compileFullReport(dt, lon, lat, { useTrueSolarTime: false }, "Asia/Shanghai", sex);
      const evts = collectReportEventWindows(r).flatMap(e => e.events)
        .filter(e => e.systemDetails?.some(d => d.system === "bazi"));
      expect(evts.length, `${dt} 八字窗应产出`).toBeGreaterThan(0);
      for (const e of evts) {
        // 零强度窗（raw 恰 0.5）映射后保持中性 0.5：方向轴上无信号，不伪造方向
        if (NEG.has(e.eventType)) {
          expect(e.probability, `${dt}/${e.eventType}@${e.year} 负事件应 ≤0.5（中性 0.5 允许）`).toBeLessThanOrEqual(0.5);
        } else {
          expect(e.probability, `${dt}/${e.eventType}@${e.year} 正事件应 ≥0.5（中性 0.5 允许）`).toBeGreaterThanOrEqual(0.5);
        }
      }
    }
  }, 300_000); // compileFullReport ×3 全量并发下超 30s 默认超时（B531 同源教训）
});
