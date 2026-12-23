#!/usr/bin/env node
/**
 * B5292 —— **大定数是否真的接进了「百年批算/交叉验证」**（可复跑闸门）
 *
 * 由来：B5291 发现 `processor` 调用 `calculateLifecycle` 时漏传 `dadingResult`
 * ⇒ 101 年 `dadingScore` 全 undefined、6 个「×大定」交叉验证对永远 nodata。
 * 这是"引擎实现了、调用方没喂"的典型，**只靠源码锁不够**：再有人把参数删掉，
 * 单测仍可能绿（测试里直接调 calculateLifecycle 时自己传了参数）。
 *
 * 本闸门用**真实的一次 compileFullReport** 判定：
 *  ① `lifecycleReport.yearlyAnalyses` 里带数值 `dadingScore` 的年数 ≥ 80（大定 flow 84 年）；
 *  ② `buildFullCrossValidation(report)` 里 6 个「×大定」对**全部有 agreement**（nodata 0）。
 *
 * 用法：`node_modules/tsx/dist/cli.mjs scripts/audit_lifecycle_dading_wiring.mjs [--json]`
 * 反证：`B5292_STRIP_DADING=1` 会把逐年的 dadingScore/Level 删掉再判 ⇒ 必须 exit 1。
 */
import fs from 'node:fs';
import { evidenceDir } from './lib/out_path.mjs';   // B5576：证据目录可覆盖（测试不写仓库）
import { compileFullReport } from '../src/engine/processor.ts';
import { buildFullCrossValidation } from '../src/engine/cross_system_integration.ts';

const CONFIG = {
  sourceEdition: 'XMSY_V1_GUJI',
  siyuAlgorithm: 'CONSTANT_DRIVE',
  mansionSystem: 'CLASSICAL_LIMIT',
  dayNightPrecision: false,
};
const STRIP = process.env.B5292_STRIP_DADING === '1';
/**
 * B5576：证据落盘目录必须可覆盖。
 * 此前无条件写 `docs/evidence/`（**仓库内已跟踪**），且 out.at 是墙钟时间 ⇒
 * 每跑一次 `npm test`、`git status` 就永久变脏，锁 `b5069`/工作区清洁要求直接失效。
 * 测试侧一律指向临时目录，仓库内证据只由**人工**显式重跑时更新。
 */
const EVIDENCE_DIR = evidenceDir('B5292_EVIDENCE_DIR');
const OUT = `${EVIDENCE_DIR}/_tmp_b5292_lifecycle_dading_audit.json`;
const OUT_STRIP = `${EVIDENCE_DIR}/_tmp_b5292_lifecycle_dading_strip.json`;

const report = compileFullReport('1984-12-10 12:00:00', 117.22, 31.82, CONFIG, 'Asia/Shanghai', '男', '未婚');
const years = report.lifecycleReport?.yearlyAnalyses ?? [];
if (STRIP) {
  for (const y of years) { delete y.dadingScore; delete y.dadingLevel; }
}
const dadingYears = years.filter((y) => typeof y.dadingScore === 'number').length;
const pairs = buildFullCrossValidation(report).pairs.filter((p) => /大定/.test(p.a) || /大定/.test(p.b));
const nodata = pairs.filter((p) => p.agreement == null).length;

const ok = dadingYears >= 80 && pairs.length === 6 && nodata === 0;
const out = {
  at: new Date().toISOString(),
  strip: STRIP,
  totalYears: years.length,
  dadingYears,
  dadingPairs: pairs.length,
  nodata,
  pairAgreements: pairs.map((p) => `${p.a}×${p.b}:${p.agreement == null ? 'nodata' : Math.round(p.agreement * 100) + '%'}`),
  ok,
};
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });
fs.writeFileSync(STRIP ? OUT_STRIP : OUT, JSON.stringify(out, null, 1), 'utf8');

if (process.argv.includes('--json')) console.log(JSON.stringify(out));
else {
  console.log(`lifecycle-dading: dadingYears=${dadingYears}/${years.length} dadingPairs=${pairs.length} nodata=${nodata} `
    + `${ok ? 'ok' : 'FAIL'}${STRIP ? '（strip 反证）' : ''}`);
}
process.exit(ok ? 0 : 1);
