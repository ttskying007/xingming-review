#!/usr/bin/env node
/**
 * B4039 — **探针等待策略审计**：内容级断言必须配"等内容出现"的等待
 *
 * 起因（B4038 实测）：迁坟复检探针原来「轮询到出现"五维|择日|迁移"字样 且文本 >1500 字，最多 30s，再等 3s」，
 * 然后断言「五维**真的出数值**、择日**真的出三阶段**」。冷启动慢一点就停在
 * 「标题有了、数值还没算出来」的中间态 ⇒ **假红**（同一次会话第二次跑就全绿）。
 *
 * 判据（纯静态）：
 *   - 目标文件：`scripts/probe_*.mjs` 里**含内容级断言**的（`PROBE_ASSERT` / `required: true` / `metric(`）；
 *   - 危险形态：**只有固定 `waitForTimeout(N)`**（没有任何 `while/for` + 条件 `break` 的轮询）；
 *   - 安全形态：出现「轮询 + 条件 break」特征（`for(` 或 `while(` 且含 `break`，或 `waitForFunction`，
 *     或 `waitForSelector`/`guard` 条件等待）。
 *
 * 用法：node scripts/audit_probe_wait_strategy.mjs [--json] [--gate] [--md <path>]
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveOutPath } from './lib/out_path.mjs';   // B4877b：绝对路径落点

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const gate = args.includes('--gate');
const mdIdx = args.indexOf('--md');
const mdPath = mdIdx >= 0 ? args[mdIdx + 1] : null;
const ROOT = process.cwd();

const files = fs.readdirSync(path.join(ROOT, 'scripts'))
  .filter((f) => f.startsWith('probe_') && f.endsWith('.mjs'))
  .map((f) => ({ rel: `scripts/${f}`, text: fs.readFileSync(path.join(ROOT, 'scripts', f), 'utf8') }));

/**
 * 反证演练注入口（同 B4037 的做法：**不往 scripts/ 丢临时文件**，避免污染真实清单与被并行分片读到）：
 * `PROBE_WAIT_EXTRA='tests/fixtures/_audit_b4039/risky.mjs'`（逗号分隔可多个）
 */
for (const rel of (process.env.PROBE_WAIT_EXTRA ?? '').split(',').filter(Boolean)) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  files.push({ rel, text: fs.readFileSync(abs, 'utf8') });
}

const HAS_CONTENT_ASSERT = /PROBE_ASSERT|required:\s*true|\.metric\(|hasFiveDims|createProbeReport/;
/** 轮询特征：循环 + 条件 break，或专用条件等待 API */
const HAS_POLLING = /for\s*\(|while\s*\(/.test('') // placeholder
  ;

const rows = files.map(({ rel, text }) => {
  const contentAssert = HAS_CONTENT_ASSERT.test(text);
  const polling = (/for\s*\([^)]*\)\s*\{[\s\S]{0,600}?break/.test(text)
    || /while\s*\([\s\S]{0,400}?break/.test(text)
    || /waitForFunction\s*\(/.test(text)
    || /waitForSelector\s*\(/.test(text));
  const fixedWaits = [...text.matchAll(/waitForTimeout\s*\(\s*(\d+)\s*\)/g)].map((m) => Number(m[1]));
  const maxFixedWait = fixedWaits.length > 0 ? Math.max(...fixedWaits) : 0;
  // 危险：有内容级断言 + 没有轮询 + 只靠固定等待（≥1000ms）
  const risky = contentAssert && !polling && maxFixedWait >= 1000;
  return {
    file: rel,
    contentAssert,
    polling,
    fixedWaits: fixedWaits.length,
    maxFixedWait,
    verdict: !contentAssert ? 'no-content-assert' : (risky ? 'risky-fixed-wait' : 'ok'),
  };
});

const summary = {
  probes: rows.length,
  withContentAssert: rows.filter((r) => r.contentAssert).length,
  risky: rows.filter((r) => r.verdict === 'risky-fixed-wait').length,
  ok: rows.filter((r) => r.verdict === 'ok').length,
};
const offenders = rows.filter((r) => r.verdict === 'risky-fixed-wait');

const out = { at: new Date().toISOString(), summary, rows };
if (asJson) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`探针 ${summary.probes} 个 ｜ 含内容级断言 ${summary.withContentAssert} ｜ **固定等待风险 ${summary.risky}** ｜ ok ${summary.ok}`);
  for (const r of offenders) {
    console.log(`  ⚠ ${r.file}  固定等待 ${r.fixedWaits} 处（最长 ${r.maxFixedWait}ms）但无"等内容出现"的轮询`);
    console.log('     处置：改成轮询到「目标内容真的出现」或 waitForFunction，最多 N 秒；否则冷启动会假红（B4038）');
  }
  if (offenders.length === 0) console.log('✅ 含内容级断言的探针都有条件等待');
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
fs.writeFileSync(
  resolveOutPath(process.env.PROBE_WAIT_OUT || 'docs/evidence/_tmp_b4039_probe_wait.json', ROOT),
  JSON.stringify(out, null, 2), 'utf8',
);
if (mdPath) {
  const lines = ['# 探针等待策略审计（B4039）', '', `含内容级断言 ${summary.withContentAssert} ｜ 固定等待风险 ${summary.risky} ｜ ok ${summary.ok}`, '', '| 探针 | 判定 | 固定等待 |', '|---|---|---|'];
  for (const r of rows) lines.push(`| \`${r.file}\` | ${r.verdict} | ${r.fixedWaits} 处 / 最长 ${r.maxFixedWait}ms |`);
  fs.writeFileSync(path.join(ROOT, mdPath), lines.join('\n'), 'utf8');
}
if (gate && offenders.length > 0) process.exit(1);
process.exit(0);
