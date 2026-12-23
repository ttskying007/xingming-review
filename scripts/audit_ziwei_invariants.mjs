#!/usr/bin/env node
/**
 * B5637 —— 紫微盘结构不变量审计（逐块对拍：宫位 / 主星 / 四化 / 命身 / 大限 / 分数口径）
 * 用法：npx tsx scripts/audit_ziwei_invariants.mjs [--birth "2000-01-01T12:00:00"] [--gender 女] [--json] [--gate]
 * 退出码：0 通过；1 有红（--gate）
 */
import { auditZiweiChart, SIHUA_TABLE } from './lib/ziwei_invariants.mjs';
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const birth = opt('--birth', '2000-01-01T12:00:00');
const gender = opt('--gender', '女');
const asJson = argv.includes('--json');
// B5648：`--json` 时把引擎的 `[perf]` 行压掉（否则 stdout 不是合法 JSON，`| jq` 直接炸）。
// perf_logger 的阈值是**调用时现读** env，所以在这里设也来得及（引擎是下面 `await import` 的）。
if (asJson) process.env.PERF_LOG_MIN_MS = process.env.PERF_LOG_MIN_MS || '9999999';
const gate = argv.includes('--gate');

const { compileFullReport } = await import('../src/engine/processor.ts');
const { getSihuaTable } = await import('../src/engine/ziwei/ziwei_stars.ts').catch(() => ({ getSihuaTable: null }));
/** B5637：`--sweep` 跑一批生辰（结构不变量必须跨盘成立，只验一例等于没验） */
const sweep = argv.includes('--sweep');
const CASES = sweep
  ? [
      ['2000-01-01T12:00:00', '女'], ['1984-02-29T03:00:00', '男'], ['1990-06-15T23:30:00', '女'],
      ['1975-11-07T05:00:00', '男'], ['1962-04-18T14:20:00', '女'], ['2008-08-08T20:00:00', '男'],
      ['1955-12-31T00:30:00', '女'], ['1999-09-09T09:09:00', '男'], ['2020-02-29T12:00:00', '女'],
      ['1949-10-01T15:00:00', '男'],
    ]
  : [[birth, gender]];
const results = [];
for (const [b, g] of CASES) {
  const r = compileFullReport(b, 116.4, 39.9, {}, 'Asia/Shanghai', g, '未婚');
  const a = auditZiweiChart({ chart: r.ziweiChart, sihuaTableFor: getSihuaTable ?? undefined });
  results.push({ birth: b, gender: g, ...a });
}
const ok = results.every((r) => r.ok);
const checks = results.length === 1 ? results[0].checks
  : results.flatMap((r) => r.checks.filter((c) => !c.ok).map((c) => ({ ...c, detail: `${r.birth} ${r.gender}｜${c.detail}` })));
if (sweep && !asJson) {
  console.log(`紫微结构审计（${results.length} 盘）：${results.filter((r) => r.ok).length}/${results.length} 盘全绿`);
  for (const c of checks) console.log(`✗ ${c.id.padEnd(28)} ${c.detail}`);
  process.exit(gate && !ok ? 1 : 0);
}

if (asJson) console.log(JSON.stringify({ birth, gender, ok, checks }, null, 1));
else {
  console.log(`紫微结构审计：${birth} ${gender}`);
  for (const c of checks) console.log(`${c.ok ? '✓' : '✗'} ${c.id.padEnd(28)} ${c.detail}`);
  console.log(`\n汇总：${checks.filter((c) => c.ok).length}/${checks.length} 通过`);
}
process.exit(gate && !ok ? 1 : 0);
