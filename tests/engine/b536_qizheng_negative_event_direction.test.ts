/**
 * B536 守门：七政负向型事件方向修正（HEALTH_EVENT 疾厄宫唯一负型映射）。
 * 病灶：吉照疾厄输出 HEALTH_EVENT p=0.5+starWeight×1.05×0.5（太阳 0.72），
 * 融合层方向轴读作「吉向健康事件」；且凶照疾厄被 skip（HEALTH_EVENT 不在
 * ADVERSE_FLIP）——健康域只出不正确方向的窗。b531 守门 suffix 分类
 * （_LOSS/_CONFLICT/_BLOCK）漏掉无后缀的 HEALTH_EVENT。
 * 修复：凶照疾厄才产出（p<0.5 负向，凶曜过疾厄主疾）；吉照疾厄不产出。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator";

describe("B536 七政负向型事件方向修正", () => {
  it("端到端：七政 HEALTH_EVENT 全部 <0.5（凶向），且不再有吉照 HEALTH_EVENT", () => {
    const cases: Array<[string, number, number, string]> = [
      ["1984-12-10 10:00:00", 114.3, 30.6, "男"],
      ["1991-07-19 14:00:00", 116.4, 39.9, "女"],
    ];
    for (const [dt, lon, lat, sex] of cases) {
      const r = compileFullReport(dt, lon, lat, { useTrueSolarTime: false }, "Asia/Shanghai", sex);
      const entry = collectReportEventWindows(r).find(e => e.system === "qizheng");
      expect(entry, `${dt} 七政事件应产出`).toBeTruthy();
      const health = entry!.events.filter(e => e.eventType === "HEALTH_EVENT");
      for (const e of health) {
        expect(e.probability, `${dt}/HEALTH_EVENT@${e.year} 应 <0.5（凶照引动）`).toBeLessThan(0.5);
      }
      // 七政全部负向型（含 HEALTH_EVENT）均凶向
      const NEG_SUFFIXES = ["_LOSS", "_CONFLICT", "_BLOCK"];
      for (const e of entry!.events) {
        if (NEG_SUFFIXES.some(s => e.eventType.endsWith(s)) || e.eventType === "HEALTH_EVENT") {
          expect(e.probability, `${dt}/${e.eventType}@${e.year} 负向型应 <0.5`).toBeLessThan(0.5);
        }
      }
    }
  }, 300_000); // compileFullReport ×2 全量并发下超 30s 默认超时（B531 同源教训）
});
