#!/usr/bin/env node
/**
 * B5536 —— 择日简化 oracle（建除十二神 / 黄道黑道），手动、只读、不进默认 CI
 *
 * 先对拍两个纯函数（不依赖完整 Bazi 上下文）：
 *   getJianxing(monthBranch, dayBranch)
 *   getDayHuangDao(month, dayBranch)
 *
 * cases.json 契约：
 * [
 *   { "id":"c1", "input":{"monthBranch":"寅","dayBranch":"子","month":1},
 *     "expect":{"jianxing":"建","huangdaoName":"青龙","huangdaoYellow":true} }
 * ]
 *
 * 用法：node scripts/oracle/compare_zeri.mjs --dir <目录> [--json] [--fail-on-diff]
 */

import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { classifyVerdict, buildOracleOutput, formatOracleText, shouldFailOnDiff } from './lib/compare_contract.mjs';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const DIR = opt('--dir', process.env.ORACLE_ZERI_DIR || '');
const AS_JSON = args.includes('--json');
const FAIL_ON_DIFF = args.includes('--fail-on-diff');

if (!DIR) {
  console.error('node scripts/oracle/compare_zeri.mjs --dir <外部目录> [--json] [--fail-on-diff]');
  process.exit(2);
}
const casesFile = path.join(DIR, 'cases.json');
if (!fs.existsSync(casesFile)) {
  console.error(`缺少 cases.json: ${casesFile}`);
  process.exit(2);
}

const { tsImport } = await import('tsx/esm/api');
const jianxingUrl = pathToFileURL(path.resolve('src/engine/date_selection/donggong.ts')).href;
const huangdaoUrl = pathToFileURL(path.resolve('src/engine/date_selection/huangdao.ts')).href;
const { getJianxing } = await tsImport(jianxingUrl, import.meta.url);
const { getDayHuangDao, getHourHuangDao } = await tsImport(huangdaoUrl, import.meta.url);
const hoursUrl = pathToFileURL(path.resolve('src/engine/date_selection/event_hours.ts')).href;
const { scoreHour } = await tsImport(hoursUrl, import.meta.url);
const selUrl = pathToFileURL(path.resolve('src/engine/date_selection/index.ts')).href;
const { comprehensiveSelection } = await tsImport(selUrl, import.meta.url);

const cases = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
if (!Array.isArray(cases)) {
  console.error('cases.json 必须是数组');
  process.exit(2);
}

const results = [];
for (const c of cases) {
  const id = String(c?.id ?? `case-${results.length + 1}`);
  const input = c?.input ?? {};
  const exp = c?.expect ?? {};
  const fullOnly = Boolean(exp.candidateDates || exp.totalCandidates != null);
  const diffs = [];
  const missing = [];
  try {
    if (exp.jianxing != null) {
      const got = getJianxing(String(input.monthBranch ?? ''), String(input.dayBranch ?? ''));
      if (got !== exp.jianxing) diffs.push({ field: 'jianxing', expect: exp.jianxing, got });
    } else if (!fullOnly) missing.push('jianxing');

    if (exp.huangdaoName != null || exp.huangdaoYellow != null) {
      const got = getDayHuangDao(Number(input.month), String(input.dayBranch ?? ''));
      if (exp.huangdaoName != null && got?.name !== exp.huangdaoName) diffs.push({ field: 'huangdaoName', expect: exp.huangdaoName, got: got?.name });
      if (exp.huangdaoYellow != null && Boolean(got?.isYellow) !== Boolean(exp.huangdaoYellow)) diffs.push({ field: 'huangdaoYellow', expect: exp.huangdaoYellow, got: got?.isYellow });
    } else if (!fullOnly) missing.push('huangdao');

    if (Array.isArray(exp.hours)) {
      const got = getHourHuangDao(String(input.dayBranch ?? ''));
      for (const want of exp.hours) {
        const g = got.find((x) => x.hour === want.hour);
        if (!g) { diffs.push({ field: `hours.${want.hour}`, expect: want, got: null }); continue; }
        if (want.name != null && g.name !== want.name) diffs.push({ field: `hours.${want.hour}.name`, expect: want.name, got: g.name });
        if (want.isYellow != null && Boolean(g.isYellow) !== Boolean(want.isYellow)) diffs.push({ field: `hours.${want.hour}.isYellow`, expect: want.isYellow, got: g.isYellow });
      }
    } else if (!fullOnly) missing.push('hours');

    // B5571：完整候选日集合（需要 input.context: DateSelectionContext）
    if (Array.isArray(exp.candidateDates) || exp.totalCandidates != null) {
      if (!input.context) { missing.push('context'); }
      else {
        const r = comprehensiveSelection(input.context);
        const gotDates = (r?.candidates ?? []).map((c) => String(c.date));
        if (Array.isArray(exp.candidateDates)) {
          const want = exp.candidateDates.map(String);
          const sameSet = want.length === gotDates.length && want.every((d) => gotDates.includes(d));
          if (!sameSet || (exp.exactOrder === true && want.join(',') !== gotDates.join(','))) {
            diffs.push({ field: 'candidateDates', expect: want, got: gotDates });
          }
        }
        if (exp.totalCandidates != null && Number(exp.totalCandidates) !== gotDates.length) {
          diffs.push({ field: 'totalCandidates', expect: exp.totalCandidates, got: gotDates.length });
        }
      }
    }

    if (Array.isArray(exp.hourScores)) {
      for (const want of exp.hourScores) {
        const got = scoreHour(String(input.dayStem ?? ''), String(want.branch ?? ''), String(input.eventLabel ?? ''));
        if (want.score != null && Number(got?.score) !== Number(want.score)) {
          diffs.push({ field: `hourScores.${want.branch}.score`, expect: want.score, got: got?.score });
        }
        if (want.reasonIncludes && !String(got?.reason ?? '').includes(want.reasonIncludes)) {
          diffs.push({ field: `hourScores.${want.branch}.reason`, expect: want.reasonIncludes, got: got?.reason });
        }
      }
    } else if (!fullOnly) missing.push('hourScores');
  } catch (e) {
    results.push({ id, verdict: 'implementation_error', error: String(e?.message ?? e), diffs: [] });
    continue;
  }
  results.push({ id, verdict: classifyVerdict({ diffs, missing }), diffs, missing });
}

const out = buildOracleOutput({ cases, results, note: '只读对拍，不自动改分' });
if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else console.log(formatOracleText(out));
if (shouldFailOnDiff(out, FAIL_ON_DIFF)) process.exit(1);
