#!/usr/bin/env node
/**
 * B5134 —— **「哪一片最久没跑 / 哪一片从来没跑」体检**（报告型，不做时间型门禁）
 *
 * 由来（B5133）：`components + utils` 自 B5124 后一直没跑，**一跑就抓到证据过期** ——
 * 门禁的盲区正在"很久没跑的片"里。而旧 `_test_logs/summary.json` 每次分片跑都**整体覆盖**，
 * 只留最后一次那一片 ⇒ 这件事之前**根本看不见**（B5134 已改为按 key 合并 + 每片 `at`）。
 *
 * 本脚本只**陈述事实**：每片最后一次实跑的 `at` 与用例数、最旧的一片、从未跑过的片。
 * **不做红/绿判定** —— “几天没跑就红”是时间炸弹（B5065 明确不可用）。
 *
 * 用法：
 *   node scripts/report_test_freshness.mjs
 *   node scripts/report_test_freshness.mjs --json
 */
import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { inspectSegmentFreshness, TEST_SEGMENT_KEYS } from './lib/test_segments.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json'], 'node scripts/report_test_freshness.mjs [--json]');
const AS_JSON = argv.includes('--json');

const FILE = path.join('_test_logs', 'summary.json');
let segments = [];
let updatedAt = '';
try {
  const j = JSON.parse(readFileSync(FILE, 'utf8'));
  segments = Array.isArray(j?.segments) ? j.segments : [];
  updatedAt = String(j?.updatedAt ?? '');
} catch { /* 没跑过分片：下面会全部报「从未跑过」 */ }

const r = inspectSegmentFreshness(segments, TEST_SEGMENT_KEYS);

if (AS_JSON) {
  process.stdout.write(JSON.stringify({ file: FILE, updatedAt, ...r }, null, 1) + String.fromCharCode(10));
  process.exit(0);
}

if (!existsSync(FILE)) console.log(`（${FILE} 不存在 —— 这一台还没跑过分片）`);
else if (updatedAt) console.log(`分片汇总最后更新：${updatedAt}`);

for (const s of r.listed) {
  console.log(`  · ${s.key.padEnd(13)} ${String(s.at || '(无时间)').padEnd(22)} 用例 ${s.total}`);
}
if (r.oldest) console.log(`最旧的一片：**${r.oldest.key}**（${r.oldest.at || '无时间'}）`);
if (r.missing.length) {
  console.log(`从未跑过的片：**${r.missing.join(', ')}** —— 它们的门禁结论目前没有本机证据`);
} else {
  console.log(`全部 ${TEST_SEGMENT_KEYS.length} 片都有实跑记录`);
}
console.log('提示：本报告只陈述事实，不做红/绿（时间型门禁不可用，B5065）。');
