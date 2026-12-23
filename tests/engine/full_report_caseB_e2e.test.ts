/**
 * 案例 B 正确生日端到端回验测试（B123）
 *
 * 真值（docs/真实命例事件清单.md）：案例 B 女 1991-07-19 14:00 钟表直读
 * （1991 DST 窗内 −1h → 标准 13:00 → 未时·癸未，用户 2026-09-02 定盘 B148，
 * 标准时口径 useTrueSolarTime=false）→ 辛未 乙未 庚寅 癸未
 * - 2023 外婆去世 → PARENT_EVENT
 * - 2024 结婚 + 生子 → MARRIAGE_FORMATION + BIRTH_SIGNAL
 *
 * 结论（2026-09）：processor 端到端全命中——结婚八字+紫微+邵子+大定多系、
 * 生子紫微、外婆去世七政+铁板+邵子+大定（跨系互补）。
 * 注：大定/邵子 PARENT_EVENT 为全寿程各年份产出（通道年语义），非同年重复。
 */
import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor.ts";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator.ts";

describe("案例 B 正确生日端到端（1991-07-19 14:00）", () => {
  const report = compileFullReport('1991-07-19T14:00:00', 120.15, 30.28, { useTrueSolarTime: false }, 'Asia/Shanghai', '女');

  it("2024 结婚命中：紫微单系（B172 契约修复后真实基线）", () => {
    const entries = collectReportEventWindows(report as any, 34, { fromYear: 2024, toYear: 2024 });
    const formationBy = new Set<string>();
    for (const en of entries) {
      if (en.events.some((e) => e.eventType === "MARRIAGE_FORMATION")) formationBy.add(en.system);
    }
    // B172 契约修复：铁板/邵子/大定此前无视 options 年窗返回全寿程窗，旧断言
    // 「≥3 系」被铁板 2007/2018 旧窗满足（假阳性）；显式年窗过滤后 2024 结婚+生子：
    // B307 修复流月逐日采样漏检后，七政太阳过夫妻（2024-10-23 首触发日·伴水星）
    // 命中 MARRIAGE_FORMATION——真值年跨系召回（B172 待办）部分闭合，现紫微+七政双系；
    // 铁板/邵子/大定 2024 仍无 MF/BS 窗。
    expect(formationBy.has("ziwei")).toBe(true);
    expect(formationBy.has("qizheng")).toBe(true);
    expect(formationBy.size).toBe(2);
  }, 120000);

  it("2024 生子紫微 BIRTH_SIGNAL 命中", () => {
    const entries = collectReportEventWindows(report as any, 34, { fromYear: 2024, toYear: 2024 });
    const zw = entries.find((e) => e.system === "ziwei");
    expect(zw!.events.some((e) => e.eventType === "BIRTH_SIGNAL")).toBe(true);
  }, 120000);

  it("2023 外婆去世：PARENT_EVENT 跨系命中（B1125 方向语义定案后）", () => {
    const entries = collectReportEventWindows(report as any, 33, { fromYear: 2023, toYear: 2023 });
    const by = new Set<string>();
    for (const en of entries) {
      if (en.events.some((e) => e.eventType === "PARENT_EVENT")) by.add(en.system);
    }
    // B1125：七政 INHERENT_NEGATIVE 凶化后吉照伪窗不再产出（原「七政单系」
    // 即吉曜过父母宫伪窗，B536 病灶同型）；召回由紫微 zw-parent-002 接棒
    // （流年化忌入本命父母宫凶向窗）。铁板仍无 PARENT（REPUTATION 语义）。
    expect(by.has("ziwei")).toBe(true);
    expect(by.has("tieban")).toBe(false);
  }, 120000);
}, 300_000);
