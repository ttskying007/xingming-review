#!/usr/bin/env node
/**
 * B4606 —— 面板层「截断可见性」普查（导出侧已有 `audit:truncation`，面板侧此前没有）
 *
 * 判据：`src/components/panels/**` 与 `src/components/visualizations/**` 里，列表类 `.slice(0, N)`
 * 必须满足其一：① 用 `visibleReadings` / `takeWithNote`；② 附近有「共 N」「列前」等提示；
 * ③ 带 `trunc-ok: <理由>` 注释。
 *
 * ⚠️ **本工具默认是报告型，不接 preflight 门禁**：面板里 150+ 处 slice 中很大一部分是
 * **AI 提示词/上下文拼装**（例如 `CaseComparisonView` 把条款截前 8 条塞进 prompt），
 * 它们与"展示给用户"无关；直接做门禁会**一片红且大部分是假阳性**（B4574 的教训）。
 * 需要门禁时应先按"是否渲染到 DOM"分诊，再由人工把真展示项移到 `visibleReadings`。
 *
 * 用法：node scripts/audit_panel_truncation.mjs [--json] [--gate]
 * 退出码：`--gate` 且存在未标注项 ⇒ 1。
 */
import fs from 'node:fs';
import path from 'node:path';
import { EXEMPT_MARKERS, findUnmarkedSlices, summarize } from './lib/truncation_visibility.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--gate'], 'audit_panel_truncation');

const ROOTS = ['src/components/panels', 'src/components/visualizations'];
/**
 * B4800 —— 豁免标记**单一真源**：此前脚本一份、库默认值一份（B4795 只改了脚本那份，
 * 库默认值漏了「…/共 /列前」⇒ 直接用库的锁与单测会把已标注的判成未标注）。
 */
const MARKERS = EXEMPT_MARKERS;

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  if (e.isDirectory()) return walk(p);
  return /\.(tsx?|jsx?)$/.test(e.name) ? [p] : [];
});

/**
 * B4824 —— **基线清零后的端到端反证通道**。
 *
 * 面板截断未标注已清零（31 → **0**），`PANEL_TRUNC_BASELINE=0` 时
 * `run('0')` 不再能证明「闸门会红」（B4097：反证不能依赖非零基线）。
 * 现支持 `PANEL_TRUNC_EXTRA_DIR`（额外扫描目录，仅演练用）—— 锁里往临时目录
 * 塞一个未标注的 `.slice(0, 3)`，必须 exit 1 并点名它（B3862 `AUDIT_EXTRA_DIR` 同族）。
 */
const EXTRA_DIR = process.env.PANEL_TRUNC_EXTRA_DIR;
const hits = [];
const scanRoots = EXTRA_DIR ? [...ROOTS, EXTRA_DIR] : ROOTS;
for (const root of scanRoots) {
  if (!fs.existsSync(root)) continue;
  for (const f of walk(root)) {
    hits.push(...findUnmarkedSlices(fs.readFileSync(f, 'utf8'), f.split(String.fromCharCode(92)).join('/'), { markers: MARKERS }));
  }
}
const sum = summarize(hits);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ ...sum, hits }, null, 2));
} else {
  console.log(`面板截断可见性：${ROOTS.join(' + ')} ｜ **未标注列表截断 ${sum.total}**`);
  for (const [f, n] of Object.entries(sum.byFile).sort((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`  ${n} 处  ${f}`);
  for (const h of hits.slice(0, 15)) console.log(`  L${h.line} ${h.file}\n     ${h.text}`);
}
/**
 * B4792 —— **棘轮基线**：面板侧历史欠账 143 处（B4791 剔除字符串裁剪后），
 * 一次清零不现实，但**不许再涨**。`PANEL_TRUNC_BASELINE`（默认 0）以上即红。
 * 口径同 B3924/B4030：基线只许降；降到 0 后本闸门就是硬门禁。
 */
const BASELINE = (() => {
  const v = Number(process.env.PANEL_TRUNC_BASELINE ?? 0);
  return Number.isFinite(v) && v >= 0 ? v : 0;
})();
if (process.argv.includes('--gate') && sum.total > BASELINE) {
  console.error(`
❌ 面板里有 ${sum.total} 处未标注的列表截断（基线 ${BASELINE}；用 visibleReadings，或写「共 N」/trunc-ok 理由）`);
  process.exit(1);
}
/** B4794：`--json` 时**不许往 stdout 追加人类可读行**（否则 JSON 解析失败，消费者只能看到报错） */
if (process.argv.includes('--gate') && BASELINE > 0 && !process.argv.includes('--json')) {
  console.log(`  （棘轮基线 ${BASELINE}；当前 ${sum.total} ≤ 基线，允许通过 —— 只许降）`);
}
