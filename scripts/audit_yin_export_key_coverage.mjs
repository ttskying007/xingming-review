#!/usr/bin/env node
/**
 * B5521 —— 阴宅导出「字段覆盖」闸门（真实报告 vs 导出源码）
 *
 * 现象：逐批扫「引擎有、纸面无」靠人肉 rg，扫完没有结论表；
 * 下一个人会重新评估同一批键。这里把「不导出」变成**显式裁定**。
 *
 * 判据：取真实报告 `results[0].details` 的顶层键，与 `fengshui_pdf_export.ts` 源码比对；
 * 源码里没出现的键必须在本文件 `ALLOWLIST` 登记理由，否则 exit 1。
 *
 * 用法：
 *   node scripts/audit_yin_export_key_coverage.mjs [--json] [--gate] [--report <json>]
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
const REPORT = opt('--report', 'docs/evidence/_tmp_b4235_report_with_buildings.json');
const EXPORT_SRC = 'src/utils/fengshui_pdf_export.ts';

if (!fs.existsSync(REPORT)) {
  console.error(`缺少真实报告: ${REPORT}（先跑一次阴宅导出或指定 --report）`);
  process.exit(2);
}
if (!fs.existsSync(EXPORT_SRC)) {
  console.error(`缺少导出源码: ${EXPORT_SRC}`);
  process.exit(2);
}

/**
 * 已裁定的「不在导出源码里出现」的键。每条必须写理由与替代出口。
 * 新增键若不导出，先在这里说明；否则闸门红。
 */
const ALLOWLIST = {
  facingMountainName: '导出「坐向与辅弼」已用 details.sitting/facing 输出「坐 X 向 Y」，该键是同一信息的短名',
  sittingMountainName: '同上（sitting/facing 已覆盖）',
  sittingFacing: '同上（导出按 sitting+facing 拼「坐 X 向 Y」，不直接印该键）',
  osmTimings: '内部耗时遥测（dem/terrain/osm/analysis ms），不是客户内容',
  extendedAnnotations: '引擎标注通过面板 mergedAnnotations → extras.annotations → 「图上要素详解」出口；不经该键名',
  xingjiaTokens: '内部特征 token（earth_mountain 等），不上纸',
};

const raw = JSON.parse(fs.readFileSync(REPORT, 'utf8'));
const report = raw.report ?? raw;
const details = report?.results?.[0]?.details;
if (!details || typeof details !== 'object') {
  console.error('报告里没有 results[0].details');
  process.exit(2);
}
/**
 * B5531 —— 「键出现」不等于「值上纸」：抽 6 个代表值，必须出现在真实打印 HTML。
 */
const REPRESENTATIVE = [
  { label: 'bestPoints[0].score', get: (d) => d?.bestPoints?.[0]?.score },
  { label: 'veinStandard.xueQing.qiGather.value', get: (d) => d?.veinStandard?.xueQing?.qiGather?.value },
  { label: 'waterExtended.tianmenDihu.tianmenOpenness', get: (d) => d?.waterExtended?.tianmenDihu?.tianmenOpenness },
  { label: 'wangXiang.type', get: (d) => d?.wangXiang?.type },
  { label: 'wangXiang.wangStar', get: (d) => d?.wangXiang?.wangStar },
  { label: 'luMaGuiRen.ma.diZhi', get: (d) => d?.luMaGuiRen?.ma?.diZhi },
];
const { tsImport } = await import('tsx/esm/api');
const modUrl = pathToFileURL(path.resolve('src/utils/fengshui_pdf_export.ts')).href;
const { buildFengshuiPrintHTML } = await tsImport(modUrl, import.meta.url);
const html = buildFengshuiPrintHTML(report, 'yin');
const missingValues = [];
const staleRepresentatives = [];
for (const r of REPRESENTATIVE) {
  const v = r.get(details);
  if (v === null || v === undefined || typeof v === 'object') { staleRepresentatives.push(r.label); continue; }
  const text = String(v);
  if (!html.includes(text)) missingValues.push({ label: r.label, value: text });
}

const src = fs.readFileSync(EXPORT_SRC, 'utf8');
const keys = Object.keys(details).filter((k) => details[k] != null);
const missing = keys.filter((k) => !src.includes(k));
const unregistered = missing.filter((k) => !(k in ALLOWLIST));
const stale = Object.keys(ALLOWLIST).filter((k) => !missing.includes(k));

/** B5589：真打印 HTML 里未中文化的键名（`key=value` 形态） */
const rawKeys = findRawKeyLabels(html);
/** B5590：键中文化了但**值**仍是英文码（`east4`/`assumed-1`/`absent`） */
const rawValues = findRawValueCodes(html);

const out = {
  report: REPORT,
  rawKeys: rawKeys.keys,
  rawKeyTotal: rawKeys.total,
  rawValueCodes: rawValues.values,
  rawValueTotal: rawValues.total,
  fields: keys.length,
  missing: missing.length,
  unregistered,
  missingValues,
  staleRepresentatives,
  stale,
  allowlist: ALLOWLIST,
  note: '源码出现即视为有出口（含注释/间接引用）；本闸门只守「没出现且没登记」',
};

if (process.env.YIN_COVERAGE_EVIDENCE) {
  fs.mkdirSync(path.dirname(process.env.YIN_COVERAGE_EVIDENCE), { recursive: true });
  fs.writeFileSync(process.env.YIN_COVERAGE_EVIDENCE, JSON.stringify(out, null, 2));
}

if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`字段 ${keys.length} ／ 源码未出现 ${missing.length}（已登记 ${missing.length - unregistered.length}）｜代表值缺 ${missingValues.length}｜rawKey ${rawKeys.total}｜rawValue ${rawValues.total}`);
  if (rawKeys.total) console.log(`  ✗ 未中文化的键名: ${rawKeys.keys.join(', ')}`);
  if (rawValues.total) console.log(`  ✗ 未中文化的值: ${rawValues.values.join(', ')}`);
  for (const k of unregistered) console.log(`  ✗ 未登记的不导出键: ${k}`);
  for (const m of missingValues) console.log(`  ✗ 代表值未出现: ${m.label}=${m.value}`);
  for (const k of staleRepresentatives) console.log(`  · 代表字段已不存在（建议换）: ${k}`);
  for (const k of stale) console.log(`  · 豁免已失效: ${k}（源码已出现）`);
}

if (GATE && (unregistered.length > 0 || missingValues.length > 0 || rawKeys.total > 0 || rawValues.total > 0)) process.exit(1);
