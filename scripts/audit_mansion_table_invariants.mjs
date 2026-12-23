#!/usr/bin/env node
/**
 * B5613 —— **七政 28 宿宿度表外部锚闸门**（顺序 / 总跨 / 连续 / 宿主）
 * 用法：`node_modules/tsx/dist/cli.mjs scripts/audit_mansion_table_invariants.mjs [--json] [--gate] [--selftest]`
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';
import { checkMansionTables, CLASSIC_MANSION_28 } from './lib/mansion_table_contract.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

const { MANSION_CONFIG } = await import('../src/engine/mansion_config.ts');

if (args.includes('--selftest')) {
  const base = MANSION_CONFIG.CLASSICAL_LIMIT;
  const bad = {
    ...MANSION_CONFIG,
    CLASSICAL_LIMIT: [
      { ...base[0], spanArc: 7 },            // 破坏总跨/连续
      ...base.slice(1).map((m, i) => (i === 3 ? { ...m, name: '房X' } : m)), // 破坏顺序
      // 漏掉第 28 宿的守卫：数不变，但名字变了已足够
    ].map((m, i) => (i === 10 ? { ...m, ruler: '罗睺' } : m))     // 非七政宿主
      .map((m, i) => (i === 0 ? { ...m, spanArc: 0 } : m)),        // 未登记的零宽宿
  };
  const r = checkMansionTables(bad);
  const rules = new Set(r.violations.map((v) => v.rule));
  const need = ['mansion_total', 'mansion_order', 'mansion_ruler'];
  const okSelf = need.every((n) => rules.has(n));
  console.log(`self-test：抓到 ${r.violations.length} 条（${[...rules].join(', ')}）`);
  process.exit(okSelf ? 0 : 1);
}

const { violations, stats } = checkMansionTables(MANSION_CONFIG);
const ok = violations.length === 0;
const out = {
  at: new Date().toISOString(),
  systems: stats.systems,
  zeroSpan: stats.zeroSpan ?? [],
  order: CLASSIC_MANSION_28.join(''),
  violations: violations.slice(0, 20),
  violationCount: violations.length,
  ok,
  note: '外部锚：28 宿顺序（角…轸）+ 各体系总跨（360/360/360/359.50/365.25）+ 连续无重叠 + 宿主∈七政',
};
const outPath = resolveOutPath(process.env.MANSION_TABLE_EVIDENCE || evidencePath('_tmp_b5613_mansions.json'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

if (AS_JSON) console.log(JSON.stringify(out, null, 1));
else {
  console.log(`28 宿宿度：${stats.systems} 个体系｜已登记零宽 ${(stats.zeroSpan ?? []).join('、') || '无'}｜违例 ${violations.length}${ok ? ' ✅' : ' ✗'}`);
  for (const v of violations) console.log(`  ✗ ${v.rule} ${JSON.stringify(v.detail ?? '')}`);
}
if (GATE && !ok) process.exit(1);
process.exit(0);
