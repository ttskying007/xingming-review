#!/usr/bin/env node
/**
 * B5503 —— 紫微对拍 oracle（**手动、只读、不进默认 CI**）
 *
 * 读取仓外目录的 `cases.json`（由外部实现导出），用本仓引擎重算，
 * 逐盘比较「命宫地支 + 生年四化（+ 可选主星落宫）」，输出差异分类。
 *
 * cases.json 契约：
 * [
 *   {
 *     "id": "case-1",
 *     "input": { "lunarYear":1990,"lunarMonth":1,"lunarDay":1,"hour":0,
 *                "yearGan":"庚","yearZhi":"午","gender":"male" },
 *     "expect": { "mingGong":"子", "sihua":{"lu":"太阳","quan":"武曲","ke":"太阴","ji":"天同"},
 *                 "mainStars": { "子": ["紫微"] } }
 *   }
 * ]
 *
 * 分类：
 *   match               —— 全部字段一致
 *   oracle_missing      —— 外部没给该字段（不是差异）
 *   caliber_mismatch    —— 外部显式声明了不同四化流派（sihuaVersion）且结果不同
 *   implementation_diff —— 同口径下结果不一致（需人工判谁错）
 *
 * 用法：
 *   node scripts/oracle/compare_ziwei.mjs --dir <外部目录> [--json] [--fail-on-diff]
 *   ORACLE_ZIWEI_DIR=<目录> node scripts/oracle/compare_ziwei.mjs --json
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { classifyVerdict, buildOracleOutput, formatOracleText, shouldFailOnDiff, stableEqual } from './lib/compare_contract.mjs';

const USAGE = 'node scripts/oracle/compare_ziwei.mjs --dir <外部目录> [--json] [--fail-on-diff]';
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const DIR = opt('--dir', process.env.ORACLE_ZIWEI_DIR || '');
const AS_JSON = args.includes('--json');
const FAIL_ON_DIFF = args.includes('--fail-on-diff');

if (!DIR) {
  console.error(USAGE);
  process.exit(2);
}
const casesFile = path.join(DIR, 'cases.json');
if (!fs.existsSync(casesFile)) {
  console.error(`缺少 cases.json: ${casesFile}`);
  process.exit(2);
}

const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const toBranch = (v) => {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 11) return ZHI[v];
  const s = String(v ?? '').trim();
  return ZHI.includes(s) ? s : s;
};

const { tsImport } = await import('tsx/esm/api');
const engineUrl = pathToFileURL(path.resolve('src/engine/ziwei/ziwei_engine.ts')).href;
const { calculateZiweiChart } = await tsImport(engineUrl, import.meta.url);
const calUrl = pathToFileURL(path.resolve('src/engine/date_selection_engine.ts')).href;
const { solarToLunar, yearGanZhi } = await tsImport(calUrl, import.meta.url);

const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
if (!Array.isArray(cases)) {
  console.error('cases.json 必须是数组');
  process.exit(2);
}

const results = [];
for (const c of cases) {
  const id = String(c?.id ?? `case-${results.length + 1}`);
  const input = c?.input ?? {};
  let chart;
  try {
    // B5540：支持外部常用的公历输入；转换后仍用本仓农历数据排盘
    let lunar = {
      lunarYear: Number(input.lunarYear),
      lunarMonth: Number(input.lunarMonth),
      lunarDay: Number(input.lunarDay),
      hour: Number(input.hour),
      yearGan: String(input.yearGan ?? ''),
      yearZhi: String(input.yearZhi ?? ''),
    };
    if (input.solar && Number.isFinite(Number(input.solar.year))) {
      const sl = solarToLunar(new Date(Number(input.solar.year), Number(input.solar.month) - 1, Number(input.solar.day)));
      const gz = yearGanZhi(sl.year);
      lunar = {
        lunarYear: sl.year, lunarMonth: sl.month, lunarDay: sl.day,
        hour: Number(input.solar.hour ?? input.hour ?? 0),
        yearGan: String(input.yearGan ?? gz[0]),
        yearZhi: String(input.yearZhi ?? gz[1]),
      };
    }
    chart = calculateZiweiChart({
      ...lunar,
      gender: input.gender === 'female' ? 'female' : 'male',
      isLeapMonth: input.isLeapMonth === true || (input.solar ? false : input.isLeapMonth === true),
      ...(input.leapMonthStrategy ? { leapMonthStrategy: input.leapMonthStrategy } : {}),
      ...(input.sihuaVersion ? { sihuaVersion: input.sihuaVersion } : {}),
    });
  } catch (e) {
    results.push({ id, verdict: 'implementation_error', error: String(e?.message ?? e), diffs: [] });
    continue;
  }

  const exp = c?.expect ?? {};
  const diffs = [];
  const missing = [];

  if (exp.mingGong != null) {
    const want = toBranch(exp.mingGong);
    const got = ZHI[chart.mingGong] ?? String(chart.mingGong);
    if (want !== got) diffs.push({ field: 'mingGong', expect: want, got });
  } else if (!exp.starPalaces && !exp.starBranches) missing.push('mingGong');

  if (exp.sihua && typeof exp.sihua === 'object') {
    for (const k of ['lu', 'quan', 'ke', 'ji']) {
      if (exp.sihua[k] == null) { missing.push(`sihua.${k}`); continue; }
      const want = String(exp.sihua[k]);
      const got = String(chart.sihua?.[k] ?? '');
      if (want !== got) diffs.push({ field: `sihua.${k}`, expect: want, got });
    }
  } else if (!exp.starPalaces && !exp.starBranches) missing.push('sihua');

  if (exp.mainStars && typeof exp.mainStars === 'object') {
    for (const [branch, wantStars] of Object.entries(exp.mainStars)) {
      const idx = ZHI.indexOf(branch);
      const gotStars = idx >= 0 ? (chart.palaces?.[idx]?.mainStars ?? []) : [];
      const want = Array.isArray(wantStars) ? wantStars.map(String).sort() : [];
      const got = [...gotStars].map(String).sort();
      if (!stableEqual(want, got)) {
        diffs.push({ field: `mainStars.${branch}`, expect: want, got });
      }
    }
  }

  if (exp.starBranches && typeof exp.starBranches === 'object') {
    for (const [star, wantBranch] of Object.entries(exp.starBranches)) {
      const p = chart.palaces.find((x) => [...x.mainStars, ...x.auxStars, ...x.shaStars, ...x.miscStars].includes(star));
      if (!p) { diffs.push({ field: `starBranches.${star}`, expect: wantBranch, got: null }); continue; }
      if (p.dizhi !== wantBranch) diffs.push({ field: `starBranches.${star}`, expect: wantBranch, got: p.dizhi });
    }
  }

  if (exp.starPalaces && typeof exp.starPalaces === 'object') {
    for (const [star, wantPalace] of Object.entries(exp.starPalaces)) {
      const p = chart.palaces.find((x) => [...x.mainStars, ...x.auxStars, ...x.shaStars, ...x.miscStars].includes(star));
      if (!p) { diffs.push({ field: `starPalaces.${star}`, expect: wantPalace, got: null }); continue; }
      if (p.name !== wantPalace) diffs.push({ field: `starPalaces.${star}`, expect: wantPalace, got: p.name });
    }
  }

  const explicit = diffs.length && input.sihuaVersion && exp.sihua ? 'caliber_mismatch' : undefined;
  results.push({ id, verdict: classifyVerdict({ diffs, missing, explicit }), diffs, missing });
}

const out = buildOracleOutput({ cases, results });

if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else console.log(formatOracleText(out));

if (shouldFailOnDiff(out, FAIL_ON_DIFF)) process.exit(1);
