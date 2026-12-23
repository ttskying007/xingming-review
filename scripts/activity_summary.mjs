#!/usr/bin/env node
/**
 * B4229 — 行为遥测**汇总**（给"只写不读"的事件一个读者）
 *
 * ## 背景
 * `user_activity-*.jsonl` 里 `map` / `layout` / `geo` 三类事件**全仓没有读者**
 * （`calc` 也只有临时脚本在用）。按本仓一贯口径：**没有读者的事件等于没采集**，
 * 而且真去看的时候还容易被"字段缺失/恒 0"骗一次（B4228 刚踩过）。
 *
 * ## 用法
 *   node scripts/activity_summary.mjs                 # 最近 7 天
 *   node scripts/activity_summary.mjs --days 30
 *   node scripts/activity_summary.mjs --all           # 所有日志（含 log-archive 的 .gz）
 *   node scripts/activity_summary.mjs --json
 *   node scripts/activity_summary.mjs --real-only     # 剔除探针（按 userId 白名单/前缀）
 *   node scripts/activity_summary.mjs --include-probe # **保留探针**（验证"新字段真的发出去了"时用；B4943）
 *
 * ## 口径（都写死在这里，避免每次重新解释）
 * - 探针识别**不按 IP**（本部署真实用户经反代，ip 也是 127.0.0.1，B3688）：
 *   只看 `userId` 白名单（`LOG_PROBE_USER_IDS`，默认与 `HISTORY_IGNORE_USERS` 同源）与 device 前缀；
 * - `calc` 的 `ms` **只统计有值的样本** —— 缺 `ms` = 未测量，不是 0（B4228）；
 *   缺 `ms` 的引擎单独列在 `missingMs` 里，方便判断"哪些打点还没接上"；
 * - `map`/`geo` 经纬度只做 **0.01°（约 1km）网格聚类**，回答"用户主要看哪些地方"，**不当作精确位置**；
 *   纬度/经度为 0 的行（早期占位）不计入；
 * - `stay` 的 `durationMs` 可达 1 小时（B4185），所以只给分位数，不求和。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { summarizeActivity } from './lib/activity_agg.mjs';

const args = process.argv.slice(2);
const KNOWN = new Set(['--days', '--all', '--json', '--real-only', '--include-probe', '--help', '-h']);
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    if (!KNOWN.has(a)) {
      // B3947：静默丢弃未知参数 = 把"我用错了"伪装成"没有数据"
      console.error(`未知参数：${a}\n用法：node scripts/activity_summary.mjs [--days N] [--all] [--json] [--real-only]`);
      process.exit(2);
    }
    if (a === '--days') i += 1;
  }
}
const AS_JSON = args.includes('--json');
const ALL = args.includes('--all');
const REAL_ONLY = args.includes('--real-only');
/**
 * B4943 —— **保留探针**：验证"新打点字段真的发出去了"时，探针记录是**唯一**能立刻拿到的样本
 * （真实用户要等；B4936 的 `candidates`/`demGrid` 就属于这种）。默认仍剔除（探针会淹没真实统计）。
 */
const INCLUDE_PROBE = args.includes('--include-probe');
const daysIdx = args.indexOf('--days');
const DAYS = daysIdx >= 0 ? Number(args[daysIdx + 1]) : 7;
if (!Number.isFinite(DAYS) || DAYS <= 0) {
  console.error('--days 需要正整数');
  process.exit(2);
}

const DIR = process.env.LOG_DIR || path.resolve(process.cwd(), 'server', 'data');
const ARCHIVE = path.join(DIR, 'log-archive');

/** 读一个（可能 gzip 的）日志文件为行数组 */
function readLines(file) {
  try {
    const buf = readFileSync(file);
    const text = file.endsWith('.gz') ? gunzipSync(buf).toString('utf8') : buf.toString('utf8');
    return text.split('\n');
  } catch { return []; }
}

/** `user_activity-YYYYMMDD.jsonl(.gz)` → 日期数（取不到返回 null） */
function dateOf(name) {
  const m = /^user_activity-(\d{8})\.jsonl(\.gz)?$/.exec(name);
  return m ? m[1] : null;
}

const cutoff = (() => {
  const d = new Date(Date.now() - DAYS * 86400_000);
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
})();

const files = [];
if (existsSync(DIR)) {
  for (const n of readdirSync(DIR)) {
    const d = dateOf(n);
    if (!d) continue;
    if (!ALL && d < cutoff) continue;
    files.push({ file: path.join(DIR, n), day: d, gz: false });
  }
}
if (ALL && existsSync(ARCHIVE)) {
  for (const n of readdirSync(ARCHIVE)) {
    const d = dateOf(n);
    if (!d) continue;
    files.push({ file: path.join(ARCHIVE, n), day: d, gz: true });
  }
}
files.sort((a, b) => a.day.localeCompare(b.day));

const rows = [];
for (const f of files) {
  for (const line of readLines(f.file)) {
    if (!line.trim()) continue;
    try {
      const j = JSON.parse(line);
      // 窗口内再按 ts 过一遍（文件名日期可能被手工改过）
      if (!ALL && typeof j.ts === 'number') {
        const d = new Date(j.ts);
        const key = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
        if (key < cutoff) continue;
      }
      rows.push(j);
    } catch { /* 坏行跳过 */ }
  }
}

const probeUserIds = String(process.env.LOG_PROBE_USER_IDS ?? process.env.HISTORY_IGNORE_USERS ?? 'u_mv1yg78j_ip1kp9tu')
  .split(',').map((s) => s.trim()).filter(Boolean);
const devicePrefixes = String(process.env.HISTORY_IGNORE_DEVICE_PREFIXES ?? 'probe-')
  .split(',').map((s) => s.trim()).filter(Boolean);

const summary = summarizeActivity(rows, INCLUDE_PROBE ? {} : { probeUserIds, devicePrefixes });

if (AS_JSON) {
  console.log(JSON.stringify({ at: new Date().toISOString(), days: DAYS, files: files.map((f) => path.basename(f.file)), ...summary }, null, 1));
} else {
  console.log(`行为遥测汇总：${files.length} 个文件（${files.length ? files[0].day + '–' + files[files.length - 1].day : '无'}）`);
  console.log(`  行数 ${summary.rows}（探针 ${summary.probe} / 保留 ${summary.kept}）`);
  console.log(`  按类型：${Object.entries(summary.byType).map(([k, v]) => `${k} ${v}`).join(' ｜ ')}`);

  console.log('\n  calc（前端/接口计算）：');
  /**
   * B4987 —— **同名不同口径的两个引擎必须标出来**（B4985 / B4446 同族）
   *
   * 现场：本报表同时打 `fengshui-yin n=5 p50 3103ms` 与 `yin n=4 p50 9642ms`，
   * 两行挨着、单位相同、看着像“同一个东西两次测”。实则：
   * - `fengshui-yin` ← `analysis_gateway.endpointToEngine()` 按 URL 命名 ⇒ **只有 HTTP 往返**；
   * - `yin`          ← `useYinAnalysis.runPass()` 的 `markCalcStart('yin')` ⇒ **整条客户端流程**
   *                    （DEM 取数 + OSM 三件套预取 + POST），B4223 实测预取可占 99%。
   * ⇒ 9642 − 3103 ≈ 6.5s 是**浏览器侧取数**，不是“服务端算得更慢”。
   */
  const SCOPE = {
    'fengshui-yin': 'HTTP 往返',
    'fengshui-yin-correct': 'HTTP 往返',
    'fengshui-yang': 'HTTP 往返',
    yin: '整条客户端流程（含 DEM/OSM 取数）',
    yang: '整条客户端流程（含 DEM/OSM 取数）',
    'store-layout': '整条客户端流程（纯前端引擎）',
    xingpan: 'HTTP 往返（/api/calculate）',
  };
  for (const [eng, n] of Object.entries(summary.calc.byEngine)) {
    const ms = summary.calc.ms[eng];
    /**
     * **B5192 —— 未登记口径的引擎也必须标出来。**
     *
     * 现场：一次探针把 `engine: 'b5177-verify'` 写进 `user_activity`（自报身份用的临时引擎名），
     * 该行没有 `SCOPE` 条目 ⇒ 报告里这一行**没有"口径="** ⇒ `b4987` ③（"每行都带口径"）变红。
     * 判据本身是对的："没标口径的数字"和"标了口径的数字"不能并排出现。
     * 现在未登记的显式写 `口径=未登记（见台账）`，既不隐藏也不假装知道。
     */
    const scope = `  · 口径=${SCOPE[eng] ?? '未登记（该引擎没有口径说明，见台账）'}`;
    console.log(`    ${eng.padEnd(16)} n=${String(n).padStart(4)}  ${ms ? `p50 ${ms.p50}ms / p90 ${ms.p90}ms / max ${ms.max}ms（n=${ms.n}）` : '**无 ms（未测量）**'}${scope}`);
  }
  if (summary.calc.missingMs.length) {
    console.log(`    ⚠ 缺 ms 的引擎：${summary.calc.missingMs.map((x) => `${x.engine}(${x.n})`).join(', ')}——缺 = 未测量，不是 0ms`);
  }
  /**
   * B4937 —— **"15 秒能不能被解释"**（B4936 的三个规模数必须有读者）。
   * 候选多 ⇒ 降上限；单点慢 ⇒ 优化评估；`demGrid` 不同 ⇒ **不可跨地块比较**（B4295）。
   */
  const candEntries = Object.entries(summary.calc.candidates ?? {});
  const cappedEntries = Object.entries(summary.calc.cappedFromMax ?? {});
  const gridEntries = Object.entries(summary.calc.demGrids ?? {});
  if (candEntries.length || cappedEntries.length || gridEntries.length) {
    console.log('    规模数（B4936 起记录）：');
    for (const [eng, q] of candEntries) {
      console.log(`      ${eng.padEnd(14)} 候选 p50 ${q.p50} / max ${q.max}（n=${q.n}）`
        + (cappedEntries.find(([e]) => e === eng) ? ` ｜ 抽稀前最大 ${cappedEntries.find(([e]) => e === eng)?.[1]}` : ''));
    }
    if (gridEntries.length) {
      console.log(`      DEM 网格：${gridEntries.map(([g, n]) => `${g}×${n}`).join(' ｜ ')}（不同网格不可直接比耗时）`);
    }
  } else {
    console.log('    规模数：**尚无**（B4936 之后的新记录才会带 candidates/demGrid）');
  }

  console.log('\n  stay（页面停留，中位）：');
  for (const [p, q] of Object.entries(summary.stay.msTop)) {
    console.log(`    ${p.padEnd(28)} n=${String(summary.stay.byPath[p] ?? q.n).padStart(3)}  p50 ${Math.round(q.p50 / 1000)}s / max ${(q.max / 1000).toFixed(0)}s`);
  }

  console.log('\n  map / geo（用户在看哪）：');
  console.log(`    按面板：${Object.entries(summary.map.bySite).map(([k, v]) => `${k} ${v}`).join(' ｜ ') || '（无）'}`);
  console.log(`    热点网格（0.01°≈1km）：${Object.entries(summary.map.topCells).slice(0, 5).map(([k, v]) => `${k}×${v}`).join(' ｜ ') || '（无）'}`);

  /**
   * B4946 —— **`geo`/`map` 不含 `ms` 是语义**（位置上报 vs 耗时事件），要写出来，
   * 否则下一个人看到 `geo 49 条 / 0 条有 ms` 会当成漏打点。
   */
  const geoN = Number(summary.byType.geo ?? 0) + Number(summary.byType.map ?? 0);
  if (geoN > 0) {
    console.log(`    · geo/map ${geoN} 条 = **位置上报**（不含耗时；看取数耗时请用 calc 的 fengshui-yin / 服务端 yin_perf）`);
  }

  const L = summary.layout;
  console.log('\n  layout（门店尺寸 mm→m 输入值，分位）：');
  for (const k of ['width', 'depth', 'height']) {
    const q = L[k];
    console.log(`    ${k.padEnd(7)} ${q ? `n=${q.n} p50 ${q.p50} / p90 ${q.p90} / max ${q.max}` : '（无）'}`);
  }
}
