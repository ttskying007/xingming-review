#!/usr/bin/env node
/**
 * B5595 —— **命理导出「字段覆盖」闸门**：105 个顶层键，哪些根本没进导出？
 *
 * 由来（用户反馈 2026-12-08）："报告要完整、详细、全面，所有内容都要导出"。
 * 仓库里已有
 *  - `audit_report_field_consumption`（**面板**有没有读者）；
 *  - `audit_yin/yang_export_key_coverage`（风水导出字段）；
 * 但**命理导出**（`report_section_content`，23 章）从来没有"逐键覆盖"判据 ——
 * 于是"八字古籍篇结果"一大片（卷六疾病/兄弟、病源、劫持、冰渊…）可能在纸上完全不存在。
 *
 * 判据（静态，秒级）：拿真实报告的 105 个顶层键，逐个看
 *  ① `report_section_content.ts` 是否**提到该键**（= 有读出口）；
 *  ② 否则必须在 `ALLOWLIST` 里给出"不上纸"的理由；
 *  ③ 两者都没有 ⇒ 红（这就是"引擎算了、用户拿不到"）。
 *
 * 用法：`node scripts/audit_mingli_export_key_coverage.mjs [--json] [--gate] [--keys <file>]`
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';   // B5576：证据落点可覆盖

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');
const keyFileArg = args.indexOf('--keys');
const KEY_FILE = keyFileArg >= 0 ? args[keyFileArg + 1] : 'docs/evidence/_tmp_b4196_report_keys.json';
const SRC = 'src/utils/report_section_content.ts';

/**
 * 「不上纸」的白名单：每条必须写清"为什么"以及"用户在哪能看到"。
 * 口径：**内部遥测/审计轨迹**可以不上纸；**任何一个命理结论都不许**只活在内存里。
 */
const ALLOWLIST = {
  _perf: '内部计时（compileMs/segments），属遥测，不属报告内容',
  auditTrace: '规则执行审计轨迹（引擎内部证据链），面板「审计轨迹」可见；导出以结论+引文呈现',
  parallelTimeline: '并行批次时间线（内部重算容器），内容已由 timeline 章呈现',
  annualEvidence: '流年证据节点（供 auditTrace/规则匹配的中间结构），结论已进各体系章',
  fengshuiResult: '风水有独立的三份报告（阳宅/阴宅/门店）；命理报告不重复同一套结论',
  conflictAuditLogs: '冲突审计日志（引擎调试用），冲突结论已进「交叉验证」章',
  reality: '现实条件上下文（婚况/已知事件）—— 渲染在封面与各章条件里，不单独成章（避免重复）',
  siyuAlgsComparison: '四余算法版本对照（工程口径），在「版本设置」展示；导出写当前版本',
};

const src = fs.readFileSync(SRC, 'utf8');
const fixture = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8'));
const keys = Array.isArray(fixture.allTopKeys) ? fixture.allTopKeys : [];
if (keys.length === 0) {
  console.error(`缺少可用的顶层键清单：${KEY_FILE}`);
  process.exit(2);
}

const rows = keys.map((k) => {
  const referenced = src.includes(k);
  const allow = ALLOWLIST[k] ?? null;
  return { key: k, referenced, allowlisted: !!allow, allowReason: allow ?? '', ok: referenced || !!allow };
});
const missing = rows.filter((r) => !r.ok);
const allowOnly = rows.filter((r) => !r.referenced && r.allowlisted);
const staleAllow = Object.keys(ALLOWLIST).filter((k) => !keys.includes(k) || src.includes(k));

const out = {
  at: new Date().toISOString(),
  keysFile: KEY_FILE,
  total: rows.length,
  referenced: rows.filter((r) => r.referenced).length,
  allowlisted: allowOnly.length,
  missing: missing.map((r) => r.key),
  staleAllow,
  ok: missing.length === 0 && staleAllow.length === 0,
  rows,
};

// B5576/B5595：落点必须可覆盖（否则测试/preflight 会写仓库证据）
const outPath = resolveOutPath(process.env.MINGLI_EXPORT_KEYS_OUT || evidencePath('_tmp_b5595_mingli_export_keys.json'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

if (AS_JSON) process.stdout.write(JSON.stringify(out, null, 1) + String.fromCharCode(10));
else {
  console.log(
    `命理导出字段覆盖：${out.total} 键｜有出口 ${out.referenced}｜白名单 ${out.allowlisted}｜**缺 ${missing.length}**` +
      `｜白名单失效 ${staleAllow.length}${out.ok ? ' ✅' : ' ✗'}`,
  );
  for (const m of missing) console.log(`  ✗ 无出口且未登记：${m.key}`);
  for (const k of staleAllow) console.log(`  ✗ 白名单失效（已有出口或键不存在）：${k}`);
}

if (GATE && !out.ok) process.exit(1);
process.exit(0);
