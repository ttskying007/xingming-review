#!/usr/bin/env node
/**
 * B4972 闸门：`tests/` 下每个目录都必须登记为"要跑"或"豁免（含理由）"。
 * 用法：node scripts/audit_test_dir_coverage.mjs [--gate] [--json]
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { TEST_DIRS, EXEMPT, auditTestDirs } from './lib/test_dirs.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { bucketArithmetic } from './lib/bucket_arithmetic.mjs'; // B5626：分类完备单一真源

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--gate', '--json'], 'node scripts/audit_test_dir_coverage.mjs [--gate] [--json]');
const GATE = argv.includes('--gate');
const AS_JSON = argv.includes('--json');

const dirs = readdirSync('tests', { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

const walkCount = (dir) => {
  let n = 0;
  const stack = [join('tests', dir)];
  while (stack.length) {
    const p = stack.pop();
    for (const e of readdirSync(p, { withFileTypes: true })) {
      const q = join(p, e.name);
      if (e.isDirectory()) stack.push(q);
      else if (/\.test\.tsx?$/.test(e.name)) n += 1;
    }
  }
  return n;
};

const counts = Object.fromEntries(dirs.map((d) => [d, walkCount(d)]));
const r = auditTestDirs(dirs, counts);
/** B5626：**各目录之和必须等于 walker 全量**（否则"少算的目录"没人要求它出现） */
const arith = bucketArithmetic(Object.entries(counts), r.totalFiles);

if (AS_JSON) {
  console.log(JSON.stringify({ testDirs: TEST_DIRS, exempt: EXEMPT, dirs, counts, ...r }, null, 1));
} else {
  console.log(`tests/ 目录 ${dirs.length} 个 ｜ 要跑 ${TEST_DIRS.length} ｜ 豁免 ${Object.keys(EXEMPT).length}`);
  for (const d of TEST_DIRS) console.log(`  ✓ ${d.padEnd(12)} ${counts[d] ?? 0} 个测试文件`);
  for (const d of Object.keys(EXEMPT)) console.log(`  · ${d.padEnd(12)} 豁免：${EXEMPT[d]}`);
  console.log(`  **全量 = ${r.totalFiles} 个测试文件** ｜ 分类自洽：${arith.detail}`);
  if (!arith.ok) console.error(`  ✗ 分类之和 ${arith.sum} ≠ 全量 ${r.totalFiles}`);
  if (r.untracked.length) console.error(`  ✗ 未登记目录：${r.untracked.join(', ')}（新增测试目录必须进 TEST_DIRS 或 EXEMPT）`);
  if (r.badExempt.length) console.error(`  ✗ 豁免理由太短：${r.badExempt.join(', ')}`);
  if (r.emptyTracked.length) console.error(`  ✗ 登记的目录里没有测试：${r.emptyTracked.join(', ')}`);
  if (!r.untracked.length && !r.badExempt.length && !r.emptyTracked.length) console.log('✓ 目录清单完整');
}
process.exit(GATE && (r.untracked.length || r.badExempt.length || r.emptyTracked.length || !arith.ok) ? 1 : 0);
