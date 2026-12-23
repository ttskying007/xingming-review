#!/usr/bin/env node
// B5011 —— **带 shebang 的 .mjs 必须是 LF**：CRLF 会让 vite/esbuild transform 报
// `SyntaxError: Invalid or unexpected token`，而 node 自己 `node --check` 完全正常 ⇒ 静默炸测试。
//
// 现场（2026-11-24 B5010）：我用 python 写回 `scripts/lib/surface_coverage.mjs`，
// 默认换行翻译把它改成了 CRLF ⇒ **6 个测试文件全部 "0 test / SyntaxError"**（它们都 import 这个 lib）。
// 只查"被测试 import 的"文件：其余 39 个带 CRLF 的脚本从不被 import，改成 LF 是无谓的大 diff。
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--json', '--gate']);
for (const a of argv) {
  if (!KNOWN.has(a)) {
    console.error(`未知参数：${a}\n用法：node scripts/audit_shebang_import_encoding.mjs [--json] [--gate]`);
    process.exit(2);
  }
}
const asJson = argv.includes('--json');
const gate = argv.includes('--gate');

/**
 * B5013 — **BOM 会让 shebang 检测失效**（`﻿#!` 的 `buf[0]` 是 0xEF 而不是 0x23）。
 *
 * 现场：全仓实测 **11 个文件带 BOM**（three_systems_5cases.test.ts、shaozi/index.ts、
 * tieban/index.ts、ziwei_gusui_readings.ts …），全是 .ts/.tsx，**当前不影响构建与测试**
 * （esbuild/tsc 会剥 BOM）=> 本批不改这些文件（改 engine 文件要整片回归，收益为零）。
 * 但只要哪天有人给一个 shebang .mjs 加上 BOM，本闸门原本会**静默跳过**它。
 * => 检测前先跳过 BOM；带 BOM 的受检 .mjs 单独报出来（存在但只报告，不判红）。
 */
const BOM_LEN = 3;
const hasBOM = (buf) => buf.length >= BOM_LEN && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf;
const body = (buf) => (hasBOM(buf) ? buf.subarray(BOM_LEN) : buf);
const hasShebang = (buf) => { const b = body(buf); return b[0] === 0x23 && b[1] === 0x21; }; // "#!"
const hasCRLF = (buf) => body(buf).includes('\r\n');

/** 从 tests/** 里抽出所有指向仓库内 `.mjs` 的导入语句（按 `from` 后的引号串匹配） */
const targets = new Set();
const walkTests = (dir) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { walkTests(p); continue; }
    if (!/\.test\.tsx?$/.test(e.name)) continue;
    const s = fs.readFileSync(p, 'utf8');
    for (const m of s.matchAll(/from\s+['"](\.[^'"]+\.mjs)['"]/g)) {
      targets.add(path.resolve(path.dirname(p), m[1]).split(path.sep).join('/'));
    }
  }
};
if (fs.existsSync('tests')) walkTests('tests');

/** `scripts/lib/**` 里的 lib 天然可以被 import ⇒ 一律纳入 */
if (fs.existsSync('scripts/lib')) {
  for (const f of fs.readdirSync('scripts/lib')) {
    if (f.endsWith('.mjs')) targets.add(path.resolve('scripts/lib', f).split(path.sep).join('/'));
  }
}

const bad = [];
const checked = [];
const withBom = [];
for (const abs of targets) {
  if (!fs.existsSync(abs)) continue; // 断链由别的闸门管（b4963/b4964）
  const buf = fs.readFileSync(abs);
  if (hasBOM(buf)) withBom.push(abs);
  if (!hasShebang(buf)) continue; // 无 shebang ⇒ 不触发该 bug（B5013：先剥 BOM 再判）
  checked.push(abs);
  if (hasCRLF(buf)) bad.push(abs);
}

const out = {
  at: new Date().toISOString(),
  targets: targets.size,
  shebangChecked: checked.length,
  crlf: bad,
  /** B5013：带 BOM 的受检 .mjs（当前 0；存在只报告不判红） */
  withBom,
  ok: bad.length === 0,
};
if (asJson) process.stdout.write(JSON.stringify(out) + '\n');
else {
  console.log(`被测试 import 的 .mjs：${out.targets} 个 ｜ 其中带 shebang：${out.shebangChecked} 个`);
  if (bad.length) {
    console.log(`  ❌ 带 shebang 但用 CRLF（会让 vitest 报 SyntaxError）：`);
    for (const f of bad) console.log(`     ${f}`);
    console.log('  ⇒ 修法：把该文件转成 LF（不要整体转仓库，其余脚本不参与 import）');
  } else console.log('✅ 被 import 的 shebang 文件都是 LF');
}
process.exit(gate && !out.ok ? 1 : 0);
