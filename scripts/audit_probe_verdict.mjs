/**
 * B4814 —— 闸门：**每个探针要么有失败路径、要么登记为"报告型"并写理由**。
 *
 * 由来（含纠错）：B4813 台账称"110 个探针里 48 个没有失败路径"——**那是判据写错**。
 * 只找 `process.exit(1)` 会漏掉本仓最常见的**三元退出** `process.exit(out.ok ? 0 : 1)`
 * 与 `lib/probe_assert` 内部的 `finish()`。按三条口径重算：**110 个里 106 有失败路径，
 * 4 个是报告型（已登记理由），未判定 0**。
 *
 * 用法：`node scripts/audit_probe_verdict.mjs [--gate] [--json]`
 * 退出码：`--gate` 且有"既无失败路径、又没登记理由"的探针 ⇒ 1；有**多余登记** ⇒ 1（白名单腐化）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { auditProbeVerdicts, findStaleRegistrations, findUnjudgedProbes } from './lib/probe_verdict_rules.mjs';

const USAGE = 'node scripts/audit_probe_verdict.mjs [--gate] [--json]';
assertKnownFlags(process.argv.slice(2), ['--gate', '--json', '--selftest-violation'], USAGE);
const args = process.argv.slice(2);
const GATE = args.includes('--gate');
const AS_JSON = args.includes('--json');

const dir = path.resolve(process.cwd(), 'scripts');
const files = fs.readdirSync(dir)
  .filter((f) => /^probe_.*\.mjs$/.test(f))
  .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));

// B4877c —— 自证开关：造一个"只打印不退出、也没登记报告型"的假探针 ⇒ 必须被判"未判定" ⇒ exit 1
if (args.includes('--selftest-violation')) {
  const fake = [{
    file: 'probe___selftest__.mjs',
    src: ['console.log("ok");', 'process.exit(0);'].join(String.fromCharCode(10)),
  }];
  const hits = findUnjudgedProbes(fake);
  console.log(`self-test: 假探针（只打印不退出、未登记）被判未判定 ${hits.length} 条（期望 ≥1）`);
  process.exit(hits.length > 0 ? 1 : 0);
}

const rows = auditProbeVerdicts(files);
const unjudged = findUnjudgedProbes(files);
const stale = findStaleRegistrations(files);

if (AS_JSON) {
  console.log(JSON.stringify({
    scanned: rows.length,
    withFailPath: rows.filter((r) => r.hasFail).length,
    reportOnly: rows.filter((r) => !r.hasFail && r.registered).length,
    unjudged,
    staleRegistrations: stale,
  }, null, 1));
} else {
  console.log(`探针判定自检：扫 ${rows.length} 个 probe_*.mjs ｜ 有失败路径 ${rows.filter((r) => r.hasFail).length} ｜ `
    + `报告型（已登记理由）${rows.filter((r) => !r.hasFail && r.registered).length} ｜ **未判定 ${unjudged.length}** ｜ 多余登记 ${stale.length}`);
  for (const f of unjudged) console.log(`  ✗ ${f} —— 既无失败路径，也没登记理由（算出来也不会红）`);
  for (const f of stale) console.log(`  ⚠ ${f} —— 已登记"报告型"，但它其实有失败路径（白名单该删）`);
  if (unjudged.length === 0 && stale.length === 0) console.log('✅ 每个探针都会在失败时变红，或已注明"只出报告"');
}

if (GATE && (unjudged.length > 0 || stale.length > 0)) {
  console.error(`\n❌ 未判定 ${unjudged.length} ｜ 多余登记 ${stale.length}（补判据，或登记理由/删登记）`);
  process.exit(1);
}
