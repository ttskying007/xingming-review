#!/usr/bin/env node
/**
 * B5533 —— 阳宅对拍 oracle（手动、只读、不进默认 CI）
 *
 * 读取仓外目录 `cases.json`（由外部实现导出），用本仓 `analyzeYangHouse` 重算，
 * 比较 `overallScore` 与指定派的 details 字段。
 *
 * cases.json 契约：
 * [
 *   {
 *     "id": "case-1",
 *     "input": { "sitting": 180, "facing": 0 },
 *     "expect": {
 *       "overallScore": 61.5,
 *       "schools": { "bazhai": { "mingGua": "坎" }, "xuankong": { "moveInYear": 2024 } }
 *     }
 *   }
 * ]
 *
 * 分类：match / oracle_missing / implementation_diff / implementation_error
 * 用法：node scripts/oracle/compare_yang.mjs --dir <目录> [--json] [--fail-on-diff]
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { classifyVerdict, buildOracleOutput, formatOracleText, shouldFailOnDiff, stableEqual } from './lib/compare_contract.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const DIR = opt('--dir', process.env.ORACLE_YANG_DIR || '');
const AS_JSON = args.includes('--json');
const FAIL_ON_DIFF = args.includes('--fail-on-diff');

if (!DIR) {
  console.error('node scripts/oracle/compare_yang.mjs --dir <外部目录> [--json] [--fail-on-diff]');
  process.exit(2);
}
const casesFile = path.join(DIR, 'cases.json');
if (!fs.existsSync(casesFile)) {
  console.error(`缺少 cases.json: ${casesFile}`);
  process.exit(2);
}

const { tsImport } = await import('tsx/esm/api');
const modUrl = pathToFileURL(path.resolve('src/engine/fengshui/yang/index.ts')).href;
const { analyzeYangHouse } = await tsImport(modUrl, import.meta.url);

const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
if (!Array.isArray(cases)) {
  console.error('cases.json 必须是数组');
  process.exit(2);
}

const results = [];
for (const c of cases) {
  const id = String(c?.id ?? `case-${results.length + 1}`);
  let report;
  try {
    report = analyzeYangHouse(c?.input ?? {});
  } catch (e) {
    results.push({ id, verdict: 'implementation_error', error: String(e?.message ?? e), diffs: [] });
    continue;
  }
  const exp = c?.expect ?? {};
  const diffs = [];
  const missing = [];

  if (exp.overallScore != null) {
    const want = Number(exp.overallScore);
    const got = Number(report?.overallScore);
    if (!(Number.isFinite(want) && Number.isFinite(got) && Math.abs(want - got) < 0.05)) {
      diffs.push({ field: 'overallScore', expect: want, got });
    }
  } else if (!exp.schools) missing.push('overallScore');

  if (exp.schools && typeof exp.schools === 'object') {
    const bySchool = new Map((report?.results ?? []).map((r) => [r.school, r.details ?? {}]));
    for (const [school, fields] of Object.entries(exp.schools)) {
      if (!bySchool.has(school)) { missing.push(`schools.${school}`); continue; }
      for (const [k, v] of Object.entries(fields ?? {})) {
        // B5563：支持点路径（如 chart.stars），用于比较嵌套字段
        const got = k.split('.').reduce((o, seg) => (o == null ? undefined : o[seg]), bySchool.get(school));
        if (v == null) { missing.push(`schools.${school}.${k}`); continue; }
        // B5564：数组期待写成 {方向: {字段:值}} 时，按 direction 字段配对比较
        if (Array.isArray(got) && v && typeof v === 'object' && !Array.isArray(v)) {
          for (const [dir, sub] of Object.entries(v)) {
            const item = got.find((x) => x && x.direction === dir);
            if (!item) { diffs.push({ field: `schools.${school}.${k}.${dir}`, expect: sub, got: null }); continue; }
            for (const [sk, sv] of Object.entries(sub ?? {})) {
              if (!stableEqual(item[sk], sv)) {
                diffs.push({ field: `schools.${school}.${k}.${dir}.${sk}`, expect: sv, got: item[sk] });
              }
            }
          }
          continue;
        }
        if (!stableEqual(got, v)) {
          diffs.push({ field: `schools.${school}.${k}`, expect: v, got });
        }
      }
    }
  } else missing.push('schools');

  results.push({ id, verdict: classifyVerdict({ diffs, missing }), diffs, missing });
}

const out = buildOracleOutput({ cases, results, note: '只读对拍，不自动改分' });

if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else console.log(formatOracleText(out));
if (shouldFailOnDiff(out, FAIL_ON_DIFF)) process.exit(1);
