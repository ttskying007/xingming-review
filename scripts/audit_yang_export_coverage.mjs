#!/usr/bin/env node
/**
 * B5524 —— 阳宅导出覆盖闸门（真实报告 SSR）
 *
 * 不只扫源码：真跑 `buildFengshuiSectionBlocks({type:'yang'})`，检查
 * ① 每个 schoolName 在导出 HTML 里出现；
 * ② 有 details 的派不得落成「该派无结构化明细」；
 * ③ 不得出现 `：true/false`（B5523）与 NaN/undefined；
 * ④ 学校数 / 章节数可核对。
 *
 * 用法：
 *   node scripts/audit_yang_export_coverage.mjs [--json] [--gate] [--report <json>]
 */

import fs from 'node:fs';
import { findRawKeyLabels, findRawValueCodes } from './lib/export_text_leaks.mjs';   // B5589/B5590：未中文化的键/值
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const REPORT = opt('--report', 'docs/evidence/_tmp_b5524_yang_report.json');
if (!fs.existsSync(REPORT)) {
  console.error(`缺少阳宅报告: ${REPORT}`);
  process.exit(2);
}

const { tsImport } = await import('tsx/esm/api');
const modUrl = pathToFileURL(path.resolve('src/utils/report_section_content.ts')).href;
const { buildFengshuiSectionBlocks } = await tsImport(modUrl, import.meta.url);

const report = JSON.parse(fs.readFileSync(REPORT, 'utf8'));
const blocks = buildFengshuiSectionBlocks({ type: 'yang', data: report });
const html = blocks.map((b) => b.bodyHtml ?? '').join('\n');
const schools = Array.isArray(report?.results) ? report.results : [];

/**
 * B5530 —— 每派代表标量值必须出现在 HTML（抓「章节在但字段没渲染」的假覆盖）。
 * 只选区分度高的值，避免 `180`/`9` 这类到处都有的数字。
 */
const REPRESENTATIVE = {
  bazhai: 'mingGua',
  sanhe: 'bureau',
  luantou: 'sittingDirection',
  mingli: 'dayMaster',
  jiuxingfeipo: 'yearStarName',
  zhengwuxing: 'sittingFacingRelation',
};
const missingValues = [];
const staleRepresentatives = [];
for (const [school, key] of Object.entries(REPRESENTATIVE)) {
  const r = schools.find((x) => x?.school === school);
  const v = r?.details?.[key];
  if (v === null || v === undefined || typeof v === 'object') { staleRepresentatives.push(`${school}.${key}`); continue; }
  const text = String(v);
  if (!html.includes(text)) missingValues.push({ school, key, value: text });
}

const missingSchools = schools
  .map((r) => String(r?.schoolName ?? r?.school ?? ''))
  .filter((n) => n && !html.includes(n));
const emptyDetailSchools = schools
  .filter((r) => r?.details && Object.keys(r.details).length > 0)
  .filter((r) => {
    const name = String(r?.schoolName ?? r?.school ?? '');
    const i = name ? html.indexOf(name) : -1;
    if (i < 0) return false;
    return html.slice(i, i + 600).includes('该派无结构化明细');
  })
  .map((r) => String(r.schoolName ?? r.school));
const rawBool = (html.match(/：(?:true|false)/g) ?? []).length;
const nanLike = (html.match(/NaN|undefined/g) ?? []).length;

/**
 * B5535 —— 字段清单：每派 details 的键有多少在源码中「具名」出现，其余走通用摘要。
 * 只用于裁定表，不参与 gate。
 */
const srcText = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
/**
 * B5589b —— **`named` 必须排除"只在 FS_KEY_LABEL/FS_VALUE_LABEL 里出现过"的键**。
 *
 * 现场：B5589 给 37 个 raw key 补了中文标签后，`named` 从 90 跳到 93（generic 68→65）。
 * 但补标签**并没有**给这些键任何专属排版——它们仍走通用摘要。若把"标签表里出现"算成
 * "有具名出口"，这个指标会随"翻译进度"漂移，把真实覆盖度粉饰掉。
 * ⇒ 先把两张标签表从源码里抠掉再判 named。
 */
/**
 * B5595d —— **只看"阳宅生成器"这一段**（`const yangBuilders … };`），不要看全文件。
 * 否则命理覆盖章里顺手提到的通用字段（如 `status`/`period`）会把阳宅 `named` 抬高 1，
 * 造成"覆盖度提升"的假象（B5589b 的同一教训：分母/扫描范围必须先说清）。
 */
/** 剥掉"只服务命理"的块：否则通用字段名（status/eventType…）会被算成阳宅具名出口 */
function stripBlockOnce(text, marker) {
  const at = text.indexOf(marker);
  if (at < 0) return text;
  let depth = 0;
  let i = text.indexOf('{', at);
  if (i < 0) return text;
  for (; i < text.length; i += 1) {
    if (text[i] === '{') depth += 1;
    else if (text[i] === '}') {
      depth -= 1;
      if (depth === 0) return text.slice(0, at) + text.slice(i + 1);
    }
  }
  return text;
}
const yangScope = [
  'const mingliBuilders',
  'function coverageSection',
  'function localizeCoverageValue',
].reduce((acc, m) => stripBlockOnce(acc, m), srcText);
const srcWithoutLabelMaps = yangScope
  .replace(/const FS_KEY_LABEL[^=]*=\s*\{[\s\S]*?\n\};/, '')
  .replace(/const FS_VALUE_LABEL[^=]*=\s*\{[\s\S]*?\n\};/, '');
/**
 * B5554 —— 字段清单棘轮：引擎新增/删除 details 键时，必须同步裁定表与基线。
 * 只锁总量（fields/named/generic），不改判据本身。
 */
// B5589b：剔除标签表后 60/98；B5595d：再剔除「只服务命理」的块（mingliBuilders/coverage helper）
// —— 它们提到通用字段名（status/eventType…）并不等于阳宅有出口 ⇒ 真实 53/105。
const YANG_KEY_BASELINE = { fields: 158, named: 53, generic: 105 };
const keyInventory = schools.map((r) => {
  const fields = Object.keys(r?.details ?? {});
  const named = fields.filter((k) => srcWithoutLabelMaps.includes(k));
  return {
    school: String(r?.school ?? ''),
    fields: fields.length,
    named: named.length,
    generic: fields.length - named.length,
  };
});

const keyTotals = keyInventory.reduce((a, x) => ({ fields: a.fields + x.fields, named: a.named + x.named, generic: a.generic + x.generic }), { fields: 0, named: 0, generic: 0 });
const inventoryDrift = keyTotals.fields !== YANG_KEY_BASELINE.fields
  || keyTotals.named !== YANG_KEY_BASELINE.named
  || keyTotals.generic !== YANG_KEY_BASELINE.generic;

/** B5589：导出正文里未中文化的键名（`key=value` 形态）——实测 37 个 raw key 曾直接上纸 */
const rawKeys = findRawKeyLabels(html);
/** B5590：键中文化了但**值**仍是英文码（`east4`/`assumed-1`/`absent`） */
const rawValues = findRawValueCodes(html);

const out = {
  report: REPORT,
  rawKeys: rawKeys.keys,
  rawKeyTotal: rawKeys.total,
  rawValueCodes: rawValues.values,
  rawValueTotal: rawValues.total,
  schools: schools.length,
  sections: blocks.length,
  missingSchools,
  missingValues,
  staleRepresentatives,
  emptyDetailSchools,
  keyInventory,
  keyTotals,
  inventoryBaseline: YANG_KEY_BASELINE,
  inventoryDrift,
  rawBool,
  nanLike,
  note: '真跑 SSR；placeholder/rawBool/NaN 任一 >0 或 school 缺失 ⇒ gate 红',
};

if (process.env.YANG_COVERAGE_EVIDENCE) {
  fs.mkdirSync(path.dirname(process.env.YANG_COVERAGE_EVIDENCE), { recursive: true });
  fs.writeFileSync(process.env.YANG_COVERAGE_EVIDENCE, JSON.stringify(out, null, 2));
}

if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`阳宅 ${schools.length} 派 / ${blocks.length} 章；缺派 ${missingSchools.length}｜空明细 ${emptyDetailSchools.length}｜代表值缺 ${missingValues.length}｜rawBool ${rawBool}｜NaN ${nanLike}｜rawKey ${rawKeys.total}｜rawValue ${rawValues.total}`);
  if (rawKeys.total) console.log(`  ✗ 未中文化的键名: ${rawKeys.keys.join(', ')}`);
  if (rawValues.total) console.log(`  ✗ 未中文化的值: ${rawValues.values.join(', ')}`);
  for (const n of missingSchools) console.log(`  ✗ 缺派: ${n}`);
  for (const n of emptyDetailSchools) console.log(`  ✗ 有 details 却落空: ${n}`);
  for (const m of missingValues) console.log(`  ✗ 代表值未出现: ${m.school}.${m.key}=${m.value}`);
  for (const k of staleRepresentatives) console.log(`  · 代表字段已不存在（建议换）: ${k}`);
}

if (GATE && (missingSchools.length || emptyDetailSchools.length || missingValues.length || rawBool > 0 || nanLike > 0 || inventoryDrift || rawKeys.total > 0 || rawValues.total > 0)) process.exit(1);
