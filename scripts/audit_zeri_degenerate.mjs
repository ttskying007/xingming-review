#!/usr/bin/env node
/**
 * audit_zeri_degenerate.mjs —— **择日域**的跨样本恒定字段审计（B4873）
 *
 * 为什么补这一块：`audit:degenerate` 只覆盖 `/api/calculate`（命理九系）；
 * `audit:layout-degenerate`（B4862）覆盖门店/居家布局。
 * **择日**（11 流派 + 建除/丛辰/斗首…）同样纯前端，但从没被"跨样本恒定"检查过。
 *
 * 做法：5 组不同输入（坐山 × 事由 × 年份 × 月份）→ `comprehensiveSelection` →
 * 摊平标量（深度≤3）→ 比"5 组完全相同"。
 *
 * 用法（需 tsx：import TS 引擎）：
 *   npx tsx scripts/audit_zeri_degenerate.mjs [--json] [--gate]
 *   ZERI_DEGEN_EVIDENCE=<path>  证据落点（测试里指向 fixtures）
 *
 * 退出码：0 = 通过（或仅在基线内）；1 = `--gate` 且未登记恒定项 > 基线
 */
import { loadTs } from './lib/tsx_guard.mjs';   // B5209
import fs from 'node:fs';
import path from 'node:path';
import { detectDegenerate, findExtraRegistrations } from './lib/degenerate_fields.mjs';   // B4874：单一真源
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { ZERI_CASES } from './lib/zeri_degenerate_rules.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--gate']);
const argv = process.argv.slice(2);
const JSON_OUT = argv.includes('--json');
const GATE = argv.includes('--gate');
const BASELINE = Number(process.env.ZERI_DEGEN_BASELINE ?? 0);

const BAZI = { year: '庚午', month: '辛巳', day: '丙子', hour: '癸巳' };

/** 5 组输入（定义在 `scripts/lib/zeri_degenerate_rules.mjs`，便于单测直接驱动） */
const CASES = ZERI_CASES;


const { comprehensiveSelection } = await loadTs(import.meta.url, '../src/engine/date_selection/index.ts');   // B5209：统一走 tsx_guard

const reports = CASES.map((c) => ({
  label: c.label,
  report: comprehensiveSelection({
    ownerBazi: BAZI,
    sitting: c.sitting, facing: '午',
    eventType: c.event,
    yearRange: [c.year, c.year], monthRange: c.months,
    favorableElements: ['水'],
  }),
}));

/**
 * 已知"跨样本恒定是正确"的（必须写清**为什么**）。
 */
/**
 * 已知"跨样本恒定是正确"的（必须写清**为什么**）。
 *
 * **首版写了 3 条全部不存在的键**（`candidates[0].available` 等）——
 * 实测 `comprehensiveSelection` 的候选里**没有 `available` 字段**，
 * 而 `auditKnownReasons` 只查"理由够不够长"，不查"这个键到底出现过没有"
 * ⇒ 白名单可以登记一堆不存在的键（B3860 的腐化形态）。
 * 本版加了"多余登记"检查：**登记的键必须在本域实际出现过**。
 */
const KNOWN_STRUCTURAL = {
  // 目前没有需要登记的恒定项（5 组输入的 34 个键全部随坐山/事由/年份变化）
};

const result = detectDegenerate(reports, { maxDepth: 3, knownStructural: KNOWN_STRUCTURAL });

/**
 * B4873 —— **"多余登记"检查**：`KNOWN_STRUCTURAL` 里的键必须在本域真的出现过。
 * （`auditKnownReasons` 只查理由长度，查不出"登记了不存在的键"这种腐化。）
 */
const seenKeys = new Set();
for (const r of reports) {
  const { flattenScalars } = await import('./lib/degenerate_fields.mjs');
  for (const k of flattenScalars(r.report, 3).keys()) seenKeys.add(k);
}
const extraRegistrations = findExtraRegistrations(KNOWN_STRUCTURAL, seenKeys);

const summary = {
  at: new Date().toISOString(),
  batch: 'B4873',
  cases: CASES.length,
  keysSeen: result.summaries?.keysSeen ?? null,
  constants: (result.constants ?? []).length,
  zeroVariance: (result.zeroVariance ?? []).length,
  saturated: (result.saturated ?? []).length,
  knownGaps: (result.knownGapsHit ?? []).length,
  unknownConstants: (result.unknownConstants ?? []).map((c) => `${c.path ?? c.key ?? String(c)}（${c.kind ?? '?'}）`),
  extraRegistrations,
};

const evidenceFile = process.env.ZERI_DEGEN_EVIDENCE
  || path.join('docs', 'evidence', '_tmp_b4873_zeri_degenerate.json');
fs.mkdirSync(path.dirname(evidenceFile), { recursive: true });
fs.writeFileSync(evidenceFile, JSON.stringify(summary, null, 1));

if (JSON_OUT) {
  console.log(JSON.stringify(summary, null, 1));
} else {
  console.log(`择日恒定字段审计：${summary.cases} 组输入 ｜ 扫到 ${summary.keysSeen ?? '?'} 个标量键 ｜ 恒定 ${summary.constants} ｜ 零方差 ${summary.zeroVariance} ｜ **未登记 ${summary.unknownConstants.length}**`);
  for (const k of summary.unknownConstants.slice(0, 20)) console.log('  ·', k);
  console.log(`证据 → ${evidenceFile}`);
}

// 多余登记也算失败（白名单腐化，B3860）
if (summary.extraRegistrations.length > 0) {
  console.error(`✗ KNOWN_STRUCTURAL 有 ${summary.extraRegistrations.length} 条键在本域从未出现：${summary.extraRegistrations.join(', ')}`);
  process.exit(1);
}
if (GATE && summary.unknownConstants.length > BASELINE) {
  console.error(`✗ 未登记恒定字段 ${summary.unknownConstants.length} > 基线 ${BASELINE}`);
  process.exit(1);
}
process.exit(0);
