#!/usr/bin/env node
/**
 * audit_comment_strip_usage.mjs —— 剥注释必须走 `scripts/lib/comment_strip.mjs`（B4880）
 *
 * 用法：node scripts/audit_comment_strip_usage.mjs [--gate] [--json] [--selftest-violation]
 * 退出码：0 / 1
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { findInlineCommentStrips } from './lib/comment_strip_usage_rules.mjs';

const USAGE = 'node scripts/audit_comment_strip_usage.mjs [--gate] [--json] [--selftest-violation]';
assertKnownFlags(process.argv.slice(2), ['--gate', '--json', '--selftest-violation'], USAGE);
const args = process.argv.slice(2);
const GATE = args.includes('--gate');
const AS_JSON = args.includes('--json');

if (args.includes('--selftest-violation')) {
  const fake = [{ file: 'fake.mjs', src: ['  if (t.startsWith(\'//\')) return;'].join(String.fromCharCode(10)) }];
  const hits = findInlineCommentStrips(fake);
  console.log('self-test: 内联剥注释被抓 ' + hits.length + ' 条（期望 >=1）');
  process.exit(hits.length > 0 ? 1 : 0);
}

const dir = path.resolve(process.cwd(), 'scripts');
const files = [];
for (const sub of [dir, path.join(dir, 'lib')]) {
  for (const f of fs.readdirSync(sub)) {
    if (!f.endsWith('.mjs')) continue;
    files.push({ file: f, src: fs.readFileSync(path.join(sub, f), 'utf8') });
  }
}

const bad = findInlineCommentStrips(files);

if (AS_JSON) console.log(JSON.stringify({ scanned: files.length, violations: bad }, null, 1));
else {
  console.log(`剥注释单一真源审计：扫描 ${files.length} 个脚本 ｜ **内联实现 ${bad.length} 处**`);
  for (const b of bad) console.log(`  · ${b.file}:${b.line}  ${b.text}`);
  if (bad.length === 0) console.log('✅ 剥注释都走 scripts/lib/comment_strip.mjs');
}

if (GATE && bad.length > 0) {
  console.error(`\n❌ ${bad.length} 处仍在内联剥注释（改用 stripCommentLines / stripComments）`);
  process.exit(1);
}
process.exit(0);
