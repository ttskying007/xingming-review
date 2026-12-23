/**
 * 七政孕信号性别过滤测试（B128）
 *
 * 根因：HOUSE_EVENT["男女"]="PREGNANCY_SIGNAL" 不分性别——男命男女宫吉照
 * （如太阳照男女宫）也输出受孕信号，与真值不符（男命无受孕）。
 *
 * 修复：qizheng_monthly_transit 男命男女宫吉照 → CHILD_RISK（子女缘/子息信号，
 * 弱语义），PREGNANCY_SIGNAL 限于女命。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("男命七政孕信号过滤（B128）", () => {
  const report = compileFullReport('1984-12-10T10:00:00', 114.3, 30.6, {}, 'Asia/Shanghai', '男');

  it("案例 A（男）2004/2019/2024 七政无 PREGNANCY_SIGNAL", () => {
    for (const yr of [2004, 2019, 2024]) {
      const entries = collectReportEventWindows(report as any, yr - 1984, { fromYear: yr, toYear: yr });
      const qz = entries.find((e) => e.system === "qizheng");
      const ps = qz!.events.filter((e) => e.eventType === "PREGNANCY_SIGNAL");
      expect(ps.length, `${yr} 男命不应出受孕信号`).toBe(0);
    }
  }, 120000);

  it("源码含性别过滤注释与逻辑", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/qizheng/qizheng_monthly_transit.ts"), "utf-8");
    expect(src).toContain("PREGNANCY_SIGNAL");
    expect(src).toContain("chart.gender === \"男\"");
    expect(src).toContain("CHILD_RISK");
  });
});
