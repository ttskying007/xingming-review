/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * D4：报告正文编辑覆盖桥（module 单例）。
 *
 * SummaryReportPanel 的「编辑模式」把各区块正文编辑结果写入本桥
 * （section id → HTML），ExportPanel 导出时按 block.id 注入覆盖内容，
 * 现有导出链路（jspdf/html2canvas）不动，仅替换 bodyHtml。
 * 仿 report_data_bridge 纯数据通道：不触发 React 渲染，跨面板共享。
 */

const overrides: Record<string, string> = {};

/**
 * 写入某章节的编辑覆盖内容。
 * 传空字符串/纯空白 = 清除该章节覆盖（导出回落原始正文）。
 */
export function setReportOverride(sectionId: string, html: string): void {
  const clean = html.trim();
  if (clean) overrides[sectionId] = clean;
  else delete overrides[sectionId];
}

/** 读取全部覆盖（只读快照引用；无覆盖时为空对象） */
export function getReportOverrides(): Readonly<Record<string, string>> {
  return overrides;
}

/** 清空全部覆盖（报告切换/重新分析时调用） */
export function clearReportOverrides(): void {
  for (const key of Object.keys(overrides)) delete overrides[key];
}
