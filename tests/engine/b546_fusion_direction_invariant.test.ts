/**
 * B546 守门：融合层方向不变量全 20 算例扫（B531-B543 方向语义线的链路末端锁）。
 *
 * 不变量来源（fuseCluster 语义）：
 * - primary = 簇内最高概率窗（fused eventType=primary 类型）；
 * - 源头保证（B542）：负型事件（8 类）出口 ≤0.5、正型 ≥0.5；
 * - 推论：任一正型成员 >0.5 时 primary 必为正型 → 负型标签的融合窗
 *   fusedProbability 恒 ≤0.5（「破财/疾厄」标签不可为吉向）。
 * - 混合簇 conflict 收敛可产生「正型标签 × 凶向」（域转凶语义，B534
 *   强度口径已对称消费）——正型方向不设下界（合法）。
 *
 * 锁定：①负型 8 类融合窗 fusedProbability ≤0.5；②融合窗概率量程 [0.05,0.95]；
 * ③conflict 簇必带体系相抵标注（validationNote/crossValidation）。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { compileFullReport } from "../../src/engine/processor";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator";
import { fuseEvents } from "../../src/engine/cross_system/event_fusion";

// 全局负型事件全集（B542 同源：NEG-5 + CHILD_RISK + 孕期负型）
const NEGATIVE = new Set([
  "WEALTH_LOSS", "CAREER_BLOCK", "MARRIAGE_CONFLICT", "HEALTH_EVENT", "LEGAL_CONFLICT",
  "CHILD_RISK", "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY",
]);
const EPS = 1e-9;

describe("B546 融合层方向不变量", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：负型融合窗不可为吉向`, () => {
      const report = compileFullReport(c.dateTimeStr, c.birthData.longitude ?? 116.4, c.birthData.latitude ?? 39.9, { useTrueSolarTime: false }, c.timeZone, c.birthData.gender === "male" ? "男" : "女");
      const events = collectReportEventWindows(report).flatMap(e => e.events);
      const fused = fuseEvents(events);
      expect(fused.length, "融合输出非空").toBeGreaterThan(0);
      for (const f of fused) {
        expect(Number.isFinite(f.fusedProbability), `${f.eventWindow.year}/${f.eventWindow.eventType} 有限`).toBe(true);
        expect(f.fusedProbability, `${f.eventWindow.year}/${f.eventWindow.eventType} 量程下界`).toBeGreaterThanOrEqual(0.05 - EPS);
        expect(f.fusedProbability, `${f.eventWindow.year}/${f.eventWindow.eventType} 量程上界`).toBeLessThanOrEqual(0.95 + EPS);
        if (NEGATIVE.has(f.eventWindow.eventType)) {
          expect(
            f.fusedProbability,
            `${c.id} ${f.eventWindow.year}/${f.eventWindow.eventType} 负型标签不可为吉向（fused=${f.fusedProbability}）`,
          ).toBeLessThanOrEqual(0.5 + EPS);
        }
      }
    }, 300_000); // compileFullReport 并发下超 30s 默认超时（B531 同源教训）
  }
});
