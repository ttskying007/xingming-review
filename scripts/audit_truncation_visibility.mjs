#!/usr/bin/env node
/**
 * B4574 —— 闸门：导出/报告里**列表截断必须带可见提示**
 * 用法：node scripts/audit_truncation_visibility.mjs [--json] [--gate]
 * 基线：0（B4571–B4573 已清零三片）；`--gate` 有未标注截断即 exit 1。
 */
import fs from 'node:fs';
import { findUnmarkedSlices, summarize } from './lib/truncation_visibility.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--gate'], 'audit_truncation_visibility');

const FILES = [
  'src/utils/pdf_export.ts',
  'src/utils/report_section_content.ts',
  'src/utils/report_mingli_event_sections.ts',
  'src/utils/fengshui_pdf_export.ts',
];

const hits = [];
for (const f of FILES) {
  if (!fs.existsSync(f)) continue;
  hits.push(...findUnmarkedSlices(fs.readFileSync(f, 'utf8'), f));
}
const sum = summarize(hits);
const json = process.argv.includes('--json');
if (json) {
  console.log(JSON.stringify({ files: FILES, ...sum, hits }, null, 2));
} else {
  console.log(`截断可见性：${FILES.length} 文件 ｜ **未标注列表截断 ${sum.total}**`);
  for (const [f, n] of Object.entries(sum.byFile)) console.log(`  ${n} 处  ${f}`);
  for (const h of hits.slice(0, 12)) console.log(`  L${h.line} ${h.file}\n     ${h.text}`);
}
if (process.argv.includes('--gate') && sum.total > 0) {
  console.error(`\n❌ 存在 ${sum.total} 处未标注的列表截断（用 takeWithNote，或加 trunc-ok 理由）`);
  process.exit(1);
}
