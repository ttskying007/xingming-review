#!/usr/bin/env node
/**
 * audit_out_path_usage.mjs —— 落点开关必须走 `resolveOutPath`（B4878）
 *
 * 用法：node scripts/audit_out_path_usage.mjs [--gate] [--json]
 * 退出码：0 / 1（--gate 且违规 > 0）
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { findRawJoinOutPaths } from './lib/check_out_path_usage.mjs';

const USAGE = 'node scripts/audit_out_path_usage.mjs [--gate] [--json] [--selftest-violation]';
assertKnownFlags(process.argv.slice(2), ['--gate', '--json', '--selftest-violation'], USAGE);
const args = process.argv.slice(2);
const GATE = args.includes('--gate');
const AS_JSON = args.includes('--json');

const dir = path.resolve(process.cwd(), 'scripts');
const files = fs.readdirSync(dir)
  .filter((f) => f.endsWith('.mjs'))
  .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));

// B4878d —— 自证开关：内存里造一个违规形态，断言抓到 ⇒ exit 1（给 audit_gate_evidence 的真反证）
if (args.includes('--selftest-violation')) {
  const fake = [{ file: 'fake.mjs', src: "const a = path.join(ROOT, process.env.X_OUT || 'docs/evidence/x.json');" + String.fromCharCode(10) }];
  const hits = findRawJoinOutPaths(fake);
  console.log('self-test: 违规形态被抓 ' + hits.length + ' 条（期望 >=1）');
  process.exit(hits.length > 0 ? 1 : 0);
}

const bad = findRawJoinOutPaths(files, ['audit_out_path_usage.mjs']);

if (AS_JSON) {
  console.log(JSON.stringify({ scanned: files.length, violations: bad }, null, 1));
} else {
  console.log(`落点开关审计：扫描 ${files.length} 个脚本 ｜ **绕开 resolveOutPath 的落点 ${bad.length} 处**`);
  for (const b of bad) console.log(`  · ${b.file}:${b.line}  ${b.text}`);
  if (bad.length === 0) console.log('✅ 所有落点开关都走 resolveOutPath（绝对路径可用）');
}

if (GATE && bad.length > 0) {
  console.error(`\n❌ ${bad.length} 处落点仍用 path.join(ROOT, …) —— 传绝对路径会拼坏（改 resolveOutPath）`);
  process.exit(1);
}
process.exit(0);
