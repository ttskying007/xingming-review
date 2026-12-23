/**
 * R7 报告数据桥（module 单例）
 *
 * 阳宅/阴宅分析结果保存在各面板 hook 的局部 state 中，导出面板（ExportPanel）
 * 与它们不同时挂载也需取数。本桥以模块级单例保存最近一次分析结果快照，
 * 面板分析成功时写入，导出管线读取；不触发 React 渲染（纯数据通道）。
 */

export interface ReportBridgeState {
  /** 最近一次阳宅分析报告（useYangHouse 的 report） */
  yangReport: unknown | null;
  /** 最近一次阴宅分析报告（阴宅面板 effectiveReport） */
  yinReport: unknown | null;
  /** 阳宅分析时间戳 */
  yangAt: number | null;
  /** 阴宅分析时间戳 */
  yinAt: number | null;
}

const state: ReportBridgeState = {
  yangReport: null,
  yinReport: null,
  yangAt: null,
  yinAt: null,
};

export function setYangReportForExport(report: unknown | null): void {
  state.yangReport = report;
  state.yangAt = report ? Date.now() : null;
}

export function setYinReportForExport(report: unknown | null): void {
  state.yinReport = report;
  state.yinAt = report ? Date.now() : null;
}

export function getReportBridge(): Readonly<ReportBridgeState> {
  return state;
}
