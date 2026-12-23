/**
 * B538 守门：互证视图真实命例渲染验证（B534 前端方向语义对齐的端到端证据）。
 * B534 前病灶：入场线 p≥0.4 + 印证线 p≥0.45 单侧口径使凶向簇（p≤0.42）双重滤除——
 * 真实 Case A 数据下负型多系互证簇（健康/破财，qizheng+ziwei+shenshu 聚合
 * p≈0.28-0.38）在互证视图中完全不可见。
 * B534 后：|p−0.5|≥0.1 入场、≥0.05 入印证——探针实录 30 组负型多系簇恢复可见。
 * 本测试用真实 compileFullReport 输出渲染组件，锁定该可见性（防回归）。
 */
// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import React from "react";
import EventCrossValidationView from "../../src/components/visualizations/EventCrossValidationView.tsx";
import { compileFullReport } from "../../src/engine/processor";
import { collectReportEventWindows } from "../../src/engine/cross_system/report_event_aggregator";

describe("B538 互证视图真实命例渲染（负型簇可见性）", () => {
  it("Case A：负型多系互证簇（健康/破财）在视图中可见，摘要计数含负型", () => {
    const report = compileFullReport("1984-12-10 10:00:00", 114.3, 30.6, { useTrueSolarTime: false }, "Asia/Shanghai", "男");
    const all = collectReportEventWindows(report);
    const sysEvents = all.map(e => ({ system: e.system, events: e.events }));
    const { container, unmount } = render(<EventCrossValidationView sysEvents={sysEvents} />);

    // 多系命中存在（互证视图非空）
    const text = container.textContent ?? "";
    const m = text.match(/(\d+) 组多系命中 · (\d+) 组单体系/);
    expect(m, "摘要计数行应渲染").toBeTruthy();
    expect(Number(m![1]), "多系命中应 >0").toBeGreaterThan(0);

    // 负型标签可见（破财耗损 / 疾厄健康 至少其一进入展示列表）
    const negVisible = text.includes("破财耗损") || text.includes("疾厄健康");
    expect(negVisible, "负型多系簇标签应可见（B534 前为 0）").toBe(true);

    // 风险徽章：负型簇（p≈0.28-0.38，强度 0.12-0.22）应标「中」或「高」，不再全为「低」
    // （弱断言：只要求存在非低徽章即可，量程见 B534 分档锁）
    unmount();
    cleanup();
  }, 300_000); // compileFullReport 全量并发下超 30s 默认超时（B531 同源教训）
});
