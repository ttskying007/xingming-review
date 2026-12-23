#!/usr/bin/env node
/**
 * B5550 —— 择日候选日「行为契约」检查（不是外部对拍）
 *
 * 完整 `comprehensiveSelection` 需要 `DateSelectionContext`（含 Bazi），外部 cases 难以对齐；
 * 本脚本先用固定上下文检查**输出结构**，防止选日链在无声中坏掉：
 *   ① 候选非空；② 日期都在请求月内；③ 分数有限且在 0–100；
 *   ④ 按分数降序；⑤ 无重复日期；⑥ 流派结果非空。
 *
 * 用法：node scripts/oracle/check_zeri_selection.mjs [--json] [--gate]
 */

import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { validateCandidates } from './lib/zeri_selection_contract.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

const { tsImport } = await import('tsx/esm/api');
const modUrl = pathToFileURL(path.resolve('src/engine/date_selection/index.ts')).href;
const { comprehensiveSelection } = await tsImport(modUrl, import.meta.url);

const BAZI = {
  year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' },
  day: { stem: '戊', branch: '辰' }, hour: { stem: '庚', branch: '午' },
};
const YEAR = 2026, MONTH = 11;
const result = comprehensiveSelection({
  ownerBazi: BAZI, sitting: '子', facing: '午',
  eventType: '开业', yearRange: [YEAR, YEAR], monthRange: [MONTH, MONTH],
  favorableElements: ['木', '火'],
});

const candidates = Array.isArray(result?.candidates) ? result.candidates : [];
const prefix = `${YEAR}-${String(MONTH).padStart(2, '0')}-`;
const violations = validateCandidates(candidates, prefix);
if (!Array.isArray(result?.methodResults) || result.methodResults.length === 0) violations.push('no_method_results');

const scores = candidates.map((c) => Number(c.score)).filter((n) => Number.isFinite(n));
const out = {
  candidates: candidates.length,
  methods: result?.methodResults?.length ?? 0,
  scoreMin: scores.length ? Math.min(...scores) : null,
  scoreMax: scores.length ? Math.max(...scores) : null,
  violations: violations.slice(0, 20),
  violationCount: violations.length,
  note: '行为契约检查，不是外部对拍；外部 cases 需完整 Bazi 上下文',
};

if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`候选 ${out.candidates} / 流派 ${out.methods} / 分数 ${out.scoreMin}–${out.scoreMax} / 违例 ${out.violationCount}`);
  for (const v of out.violations) console.log(`  ✗ ${v}`);
}
if (GATE && out.violationCount > 0) process.exit(1);
