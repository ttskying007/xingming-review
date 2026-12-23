#!/usr/bin/env node
/**
 * B4532 —— 打印「三面覆盖」清单与源码命中情况（报告型，非闸门；闸门是 `b4521`）。
 * 用法：node scripts/audit_surface_coverage.mjs [--json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { SURFACE_TARGETS as DEFAULT_TARGETS } from './lib/surface_coverage.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--manifest'], 'node scripts/audit_surface_coverage.mjs [--json] [--manifest <file>]');
const AS_JSON = process.argv.includes('--json');
/**
 * `--manifest <file>`：**仅供反证演练**（`b4532` 锁④）——用一份"塞了假标题"的清单跑同一脚本，
 * 验证"缺口"判据不是恒真。生产路径永远读 `scripts/lib/surface_coverage.mjs`。
 */
const MI = process.argv.indexOf('--manifest');
const MANIFEST = MI >= 0 ? process.argv[MI + 1] : '';
const SURFACE_TARGETS = MANIFEST
  ? (await import(pathToFileURL(path.resolve(MANIFEST)).href)).SURFACE_TARGETS
  : DEFAULT_TARGETS;

const FILES = {
  report: 'src/utils/report_section_content.ts',
  pdf: 'src/utils/pdf_export.ts',
  pdfFengshui: 'src/utils/fengshui_pdf_export.ts',
  panels: [
    'src/components/panels/ZiweiPanel.tsx',
    'src/components/panels/ziwei/ZiweiTransitCards.tsx',
    'src/components/panels/BaziPanel.tsx',
    'src/components/panels/QizhengPanel.tsx',
    'src/components/visualizations/QizhengLiunianPanel.tsx',   // B4569：限运神煞（限运段落在该面板）
    'src/components/panels/yin/YinResultsPanel.tsx',
    'src/components/panels/FengshuiOpenDatePanel.tsx',
    'src/components/panels/FengshuiYangPanel.tsx',
    'src/components/panels/FengshuiYinPanel.tsx',
    'src/components/panels/yang/YangResultsPanel.tsx',
    'src/components/panels/FengshuiHomeLayoutPanel.tsx',   // B4594：居家（家庭成员命卦等）
  ],
};
const read = (f) => (fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '');
const reportSrc = read(FILES.report);
const pdfSrc = read(FILES.pdf) + read(FILES.pdfFengshui);
const panelSrc = FILES.panels.map(read).join('\n');

const rows = SURFACE_TARGETS.map((t) => {
  const panelHits = (t.panel ?? []).filter((p) => panelSrc.includes(p));
  const panelOk = (t.panel ?? []).length === 0 ? null : panelHits.length > 0;
  // B4565：`panel-only` 的目标**不要求**出现在导出里（但必须给理由，见下）
  const panelOnly = t.surface === 'panel-only';
  const inReport = panelOnly ? null : reportSrc.includes(t.label);
  const inPdf = panelOnly ? null : pdfSrc.includes(t.label);
  const ok = panelOnly ? panelOk === true : (inReport && inPdf && (panelOk !== false));
  const hasReason = panelOnly ? String(t.reason ?? '').trim().length >= 10 : true;
  return { ...t, inReport, inPdf, panelOk, panelHits, panelOnly, ok, hasReason };
});

const summary = {
  total: rows.length,
  report: rows.filter((r) => r.inReport === true).length,
  pdf: rows.filter((r) => r.inPdf === true).length,
  panel: rows.filter((r) => r.panelOk === true).length,
  panelOnly: rows.filter((r) => r.panelOnly).length,
  /** 缺内容 **或** panel-only 缺理由（≥10 字）都算缺口 */
  gaps: rows.filter((r) => r.ok !== true || !r.hasReason).map((r) => r.id),
};

if (AS_JSON) {
  console.log(JSON.stringify({ summary, rows }, null, 1));
} else {
  console.log(`三面覆盖：${summary.total} 项 ｜ 报告模式 ${summary.report} ｜ PDF ${summary.pdf} ｜ 面板 ${summary.panel} ｜ **缺口 ${summary.gaps.length}**`);
  for (const r of rows) {
    const mark = (v) => (v === null ? '·' : v ? '✓' : '✗');
    console.log(`  ${mark(r.inReport)}${mark(r.inPdf)}${mark(r.panelOk)} ${r.id}  ${r.label}${r.panelOnly ? '  [panel-only]' : ''}`);
  }
  if (summary.gaps.length) console.log(`缺口：${summary.gaps.join(', ')}（闸门 b4521 会红）`);
}
process.exit(0);
