/**
 * B542 守门：全 20 标准算例方向语义稳定性扫（B536/B537 端到端仅测 2 例的盲区补齐）。
 * 锁定：①每命例各系统均产出事件窗；②负向型事件（NEG-6：NEG-5+CHILD_RISK）出口全部 ≤0.5
 * （零强度中性 0.5 允许）；③正向型事件全部 ≥0.5（零强度允许）；④无 NaN/越界。
 */
import { describe, it, expect } from "vitest";
import { ALL_STANDARD_CASES } from "../fixtures/standard_cases";
import { compileFullReport } from "../../src/engine/processor";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator";

// 全局负型事件全集（融合标签语义）：8 类——NEG-5 + CHILD_RISK（B537/B543）
// + PREGNANCY_LOSS/BIOCHEMICAL_PREGNANCY（孕期负型，无后缀）
const NEGATIVE = new Set([
  "WEALTH_LOSS", "CAREER_BLOCK", "MARRIAGE_CONFLICT", "HEALTH_EVENT", "LEGAL_CONFLICT",
  "CHILD_RISK", "PREGNANCY_LOSS", "BIOCHEMICAL_PREGNANCY",
  "PARENT_EVENT", // B1125：尊长刑伤固有负型（紫微/七政/融合出口方向统一）
]);

describe("B542 全算例方向语义稳定性", () => {
  for (const c of ALL_STANDARD_CASES) {
    it(`${c.id} ${c.name}：各系统方向语义一致`, () => {
      const report = compileFullReport(c.dateTimeStr, c.birthData.longitude ?? 116.4, c.birthData.latitude ?? 39.9, { useTrueSolarTime: false }, c.timeZone, c.birthData.gender === "male" ? "男" : "女");
      const entries = collectReportEventWindows(report);
      expect(entries.length, "至少一个系统产出事件窗").toBeGreaterThan(0);
      for (const entry of entries) {
        for (const e of entry.events) {
          expect(Number.isFinite(e.probability), `${entry.system}/${e.eventType}@${e.year} 概率有限`).toBe(true);
          expect(e.probability, `${entry.system}/${e.eventType}@${e.year} 量程`).toBeGreaterThanOrEqual(0.05);
          expect(e.probability, `${entry.system}/${e.eventType}@${e.year} 量程上界`).toBeLessThanOrEqual(0.95);
          if (NEGATIVE.has(e.eventType)) {
            expect(e.probability, `${entry.system}/${e.eventType}@${e.year} 负向型应 ≤0.5（含中性）`).toBeLessThanOrEqual(0.5 + 1e-9);
          } else {
            expect(e.probability, `${entry.system}/${e.eventType}@${e.year} 正向型应 ≥0.5（含中性）`).toBeGreaterThanOrEqual(0.5 - 1e-9);
          }
        }
      }
    }, 300_000); // 20 命例 compileFullReport，并发下超 30s 默认超时（B531 同源教训）
  }
});
