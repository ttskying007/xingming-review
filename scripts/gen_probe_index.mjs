#!/usr/bin/env node
/**
 * B5173 —— **生成 `docs/probes_索引.md`**（`scripts/probe_*.mjs` 的批次索引）
 *
 * 由来：`probe_*.mjs` 是历史批次的一次性实机探针（UI/AB/网络），**大多没有 npm script**，
 * 只能靠"记得路径"手跑（B5118 记过这个毛病，但那条锁只覆盖 `audit_*`/`check_*`）。
 * 索引把"某批怎么验的"变成可查的表；本脚本是**唯一生成入口**（锁 `b5173` 对拍"每个 probe 都在表里"）。
 *
 * 用法：node scripts/gen_probe_index.mjs [--check]
 *   --check  只校验索引是否与磁盘一致（不一致 exit 1），**不写文件**（给闸门/锁用）
 */
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--check'], 'node scripts/gen_probe_index.mjs [--check]');
const CHECK = argv.includes('--check');
const OUT = 'docs/probes_索引.md';

/** 从文件名与文件头注释里取批次号 + 用途（用途取第一段 `B#### —— xxx`） */
export function describeProbe(file, src) {
  const fromName = /probe_b?(\d{3,4})/i.exec(file);
  const head = src.split('\n').slice(0, 30).join('\n');
  const m = /B(\d{3,4})\s*[—–-]+\s*([^\n*]{4,90})/.exec(head);
  const batch = m ? `B${m[1]}` : fromName ? `B${fromName[1]}` : '';
  const purpose = m ? m[2].trim() : '';
  return { batch, purpose: purpose.replaceAll('|', '/') };
}

export function buildIndex(root = process.cwd()) {
  const files = readdirSync(`${root}/scripts`).filter((f) => /^probe_.*\.mjs$/.test(f)).sort();
  const rows = files.map((f) => {
    const src = readFileSync(`${root}/scripts/${f}`, 'utf8');
    return { file: f, ...describeProbe(f, src) };
  });
  const lines = [
    '# `scripts/probe_*.mjs` 索引（B5173 生成）',
    '',
    '> **为什么有这份**：`probe_*.mjs` 是历史批次的一次性实机探针（UI/AB/网络），大多**没有 npm script**，',
    '> 只能靠"记得路径"手跑（B5118 记过这个毛病）。这里按**批次号**排一张表，找"某批怎么验的"时先查它。',
    '> **本文件由 `node scripts/gen_probe_index.mjs` 生成**；新增探针后重跑即可，锁 `b5173` 会对拍"每个 probe 文件都在表里"。',
    '',
    `共 **${rows.length}** 个探针。`,
    '',
    '| 文件 | 批次 | 用途（取自文件头注释） |',
    '|---|---|---|',
    ...rows.map((r) => `| \`${r.file}\` | ${r.batch || '—'} | ${r.purpose || '—'} |`),
    '',
  ];
  return { text: lines.join('\n'), count: rows.length, files };
}

const { text, count, files } = buildIndex();
if (CHECK) {
  if (!existsSync(OUT)) {
    console.error(`✗ ${OUT} 不存在 —— 跑 node scripts/gen_probe_index.mjs 生成`);
    process.exit(1);
  }
  const cur = readFileSync(OUT, 'utf8');
  const missing = files.filter((f) => !cur.includes(f));
  if (missing.length) {
    console.error(`✗ 索引缺 ${missing.length} 个探针：${missing.slice(0, 5).join(', ')} —— 重跑 node scripts/gen_probe_index.mjs`);
    process.exit(1);
  }
  console.log(`✓ probe 索引与磁盘一致（${count} 个）`);
  process.exit(0);
}
writeFileSync(OUT, text, 'utf8');
console.log(`probe 索引已生成：${OUT}（${count} 个）`);
