#!/usr/bin/env node
/**
 * B4828 —— **「真零引用导出」要分诊：已登记孤儿 vs 待裁定**
 *
 * 背景（B4827 差点犯的错）：`audit:unused-exports` 报 100 个「真零引用」，
 * 其中 `verifyBirthTime` 所在文件头**早写着「B388 孤儿模块 …… 勿再接线」**——
 * 按 AGENTS「引擎有实现没接线 ⇒ 接线」的直觉去接线，就是反向修改。
 *
 * 判据：对每个零引用导出所在**文件的前 3000 字符**（文件头 docblock 区）扫登记关键词：
 *   `B388` / `孤儿` / `勿再接线` / `unwired` / `未接线` / `orphan`
 * 三档：
 *   ✅ registered —— 文件头已有登记（**不要去接线**，先读登记）
 *   ⚠️ unregistered —— 无登记（待裁定：接线 / 标记为内部工具 / 删除）
 *
 * 用法：node scripts/audit_orphan_exports.mjs [--json] [--md <path>] [--gate]
 * 退出码：--gate 且 unregistered > GATE 基线 ⇒ 1
 */
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--gate', '--md'], 'audit_orphan_exports');

const JSON_OUT = process.argv.includes('--json');
const GATE = process.argv.includes('--gate');
const mdIdx = process.argv.indexOf('--md');
const MD_OUT = mdIdx >= 0 ? process.argv[mdIdx + 1] : null;
const BASELINE = Number(process.env.ORPHAN_UNREGISTERED_BASELINE ?? -1);

const REGISTER_RE = /B388|孤儿|勿再接线|unwired|未接线|orphan/i;
const HEAD_CHARS = 3000;

/** 跑 `audit_unused_exports --json`，返回 `[{name, file, line}]` */
export function collectUnusedExports(exec = execFileSync) {
  const out = String(exec(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  }) ?? '');
  const jsonText = out.slice(out.indexOf('{'));
  const j = JSON.parse(jsonText);
  const items = [];
  for (const s of j.unusedList ?? []) {
    const m = /^(.+?) @ (.+?):(\d+)$/.exec(s);
    if (!m) continue;
    items.push({ name: m[1], file: m[2].split(String.fromCharCode(92)).join('/'), line: Number(m[3]) });
  }
  return { total: j.unused ?? items.length, items };
}

/** 纯函数：按文件头是否含登记关键词分档 */
export function classifyUnused(items, readHead) {
  const byFile = new Map();
  for (const it of items) {
    if (!byFile.has(it.file)) byFile.set(it.file, readHead(it.file));
    it.registered = REGISTER_RE.test(byFile.get(it.file));
  }
  const registered = items.filter((i) => i.registered);
  const unregistered = items.filter((i) => !i.registered);
  const regFiles = new Set(registered.map((i) => i.file));
  const unregFiles = new Set(unregistered.map((i) => i.file));
  return { total: items.length, registered, unregistered, regFiles: [...regFiles], unregFiles: [...unregFiles] };
}

const readHead = (f) => {
  try { return fs.readFileSync(f, 'utf8').slice(0, HEAD_CHARS); } catch { return ''; }
};

const { total, items } = collectUnusedExports();
const cls = classifyUnused(items, readHead);
const out = {
  at: new Date().toISOString(), batch: 'B4828',
  unusedTotal: total, registered: cls.registered.length, unregistered: cls.unregistered.length,
  registeredFileCount: cls.regFiles.length, unregisteredFileCount: cls.unregFiles.length,
  unregisteredList: cls.unregistered.map((i) => `${i.name} @ ${i.file}:${i.line}`),
  unregisteredFileList: cls.unregFiles,
};

if (MD_OUT) {
  const L = ['# 零引用导出分诊（B4828）', '',
    `零引用导出 ${total} ｜ **已登记孤儿 ${cls.registered.length}**（${cls.regFiles.length} 文件）｜ **待裁定 ${cls.unregistered.length}**（${cls.unregFiles.length} 文件）`, ''];
  if (cls.unregFiles.length) {
    L.push('## ⚠️ 待裁定文件', '');
    for (const f of cls.unregFiles) L.push(`- \`${f}\``);
  }
  fs.writeFileSync(MD_OUT, L.join(String.fromCharCode(10)), 'utf8');
}
if (JSON_OUT) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`零引用导出 ${total} ｜ 已登记孤儿 ${cls.registered.length}（${cls.regFiles.length} 文件）｜ **待裁定 ${cls.unregistered.length}**（${cls.unregFiles.length} 文件）`);
  for (const f of cls.unregFiles) console.log(`  ⚠ ${f}`);
}
if (GATE && BASELINE >= 0 && cls.unregistered.length > BASELINE) {
  console.error(`\n❌ 待裁定零引用 ${cls.unregistered.length} > 基线 ${BASELINE}（新增未登记孤儿：先读文件头，再决定接线/标注/删除）`);
  process.exit(1);
}
process.exit(0);
