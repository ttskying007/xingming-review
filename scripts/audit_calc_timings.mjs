#!/usr/bin/env node
/**
 * B5144 —— **前端计算耗时：把"真实用户慢不慢"从轶事变成可判的读数**
 *
 * 由来：AGENTS §〇7 要求"日志驱动迭代"，而"前端慢"这条一直只有轶事（B4228 修过"恒 0"，
 * B4231 量过 `12.6s 是算出来的`）。本脚本直接从**真实用户**的 `user_activity-*.jsonl` 里
 * 取 `type='calc'` 的 `payload.ms`（注意：`calc` 行的耗时在 `payload.ms`，**不是顶层 `durationMs`**，
 * 见 AGENTS 里"`durationMs` 语义随 type 变"那一节），按引擎聚合 p50/p90/max，并与登记基线比较。
 *
 * 判据（纯函数 `judgeCalcTimings`）：
 *   - `n < MIN_SAMPLES(30)` ⇒ **insufficient**（样本不足，不给结论 —— 与 `yin_slow_insufficient` 同一条纪律）
 *   - `p50 > baseline * REGRESS_RATIO(2)` ⇒ **regression**（明确回归）
 *   - `p50 > baseline * WARN_RATIO(1.3)` ⇒ **drift**（漂移，值得看但不判红）
 *   - 其余 ⇒ **ok**
 *
 * 退出码：0（默认，报告型）；`--strict` 时有 regression ⇒ 1。**刻意不默认判红**：
 * 真实用户的机器/网络是外部变量，拿它当门禁会把"用户手机慢"记成"本仓代码坏了"（B5139 同一条口径）。
 *
 * 用法：
 *   node scripts/audit_calc_timings.mjs                 # 近 30 天
 *   node scripts/audit_calc_timings.mjs --days 7 --json
 *   node scripts/audit_calc_timings.mjs --strict        # 有 regression 时 exit 1
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--days', '--strict'], 'node scripts/audit_calc_timings.mjs [--json] [--days N] [--strict]');
const asJson = argv.includes('--json');
const strict = argv.includes('--strict');
const daysIdx = argv.indexOf('--days');
const DAYS = daysIdx >= 0 ? Math.max(1, Number(argv[daysIdx + 1]) || 30) : 30;

/** 基线（2026-11-27 实测，全量日志；改基线必须同时改这里的一行注释与台账） */
/**
 * **B5179 —— 基线必须跟着"口径"重标定。**
 *
 * B5178 加了"排除探针/无头 UA"过滤后，同一天的数字整体变了（探针多为缓存命中、偏快）：
 * ```
 *               过滤前(含探针)        过滤后(真实用户)
 * fengshui-yin  2262ms (n=985)  →   2454ms (n=561)
 * yin           3815ms (n=475)  →   5587ms (n=274)   ← 差 46%
 * xingpan       6452ms (n=200)  →   6487ms (n=142)
 * ```
 * 若不重标定，**下一个人会看到 `yin 1.46× 漂移`，误以为引擎变慢了** —— 其实只是分母换了。
 * 所以：**改统计口径 = 同一批里重标定基线**，并把"旧值是什么口径"写进注释。
 */
export const CALC_BASELINES = {
  xingpan: { p50: 6487, note: '完整排盘（真实用户 n=142，2026-11-27 过滤后重标定；旧值 6452 为含探针口径）' },
  yin: { p50: 5587, note: '阴宅分析（真实用户 n=274；旧值 3815 含探针，探针多为缓存命中故偏快）' },
  'fengshui-yin': { p50: 2454, note: '阴宅风水面板（真实用户 n=561；旧值 2262 为含探针口径）' },
};

/**
 * **B5175 —— 服务端整盘编译耗时也在这里判**（`server/data/calc_perf.jsonl` 的 `compileMs`）。
 *
 * **口径必须先说清（B5176 自我勘误）**：`calc_perf.jsonl` **只记 >10s 的运行**
 * （`DEFAULT_CALC_PERF_SLOW_MS = 10_000`，B3747）⇒ 它是**慢样本的选择性样本**，
 * 这里的 p50 **不是"全部排盘的中位数"**，而是"**已经超过 10s 的那些运行里**的中位数"。
 * 所以本判据只能回答"慢的那一档有没有变更慢"，**不能**回答"整体是否变慢"
 * （后者要看前端 `xingpan` 的 p50 —— 那是全量样本）。
 *
 * 2026-11-27 实测（慢样本）：n=242 ｜ p50 **12,878ms** ｜ p90 22,585ms ｜ max 43,744ms。
 */
export const SERVER_BASELINE = { p50: 12878, note: '/api/calculate 整盘编译（n=242，2026-11-27）' };

export const MIN_SAMPLES = 30;
export const WARN_RATIO = 1.3;
export const REGRESS_RATIO = 2;

/** @param {{n:number,p50:number,base:number}} x */
export function judgeCalcTimings({ n, p50, base }) {
  if (!Number.isFinite(n) || n < MIN_SAMPLES) {
    return { verdict: 'insufficient', detail: `样本 ${n} 条 < ${MIN_SAMPLES}，不给结论（未测不许报绿/报警）` };
  }
  if (!Number.isFinite(base) || base <= 0) return { verdict: 'no_baseline', detail: '没有登记基线，只报读数' };
  const ratio = p50 / base;
  if (ratio > REGRESS_RATIO) {
    return { verdict: 'regression', ratio, detail: `p50 ${p50}ms 是基线 ${base}ms 的 ${ratio.toFixed(2)} 倍（> ${REGRESS_RATIO}×）` };
  }
  if (ratio > WARN_RATIO) {
    return { verdict: 'drift', ratio, detail: `p50 ${p50}ms 是基线 ${base}ms 的 ${ratio.toFixed(2)} 倍（> ${WARN_RATIO}×，值得看）` };
  }
  return { verdict: 'ok', ratio, detail: `p50 ${p50}ms ≈ 基线 ${base}ms（${ratio.toFixed(2)}×）` };
}

const pct = (arr, p) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor(arr.length * p)))];

function collect(days) {
  const dir = path.join(process.cwd(), 'server', 'data');
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => /^user_activity-\d{8}\.jsonl$/.test(f)).sort().slice(-days);
  } catch {
    return new Map();
  }
  const byEngine = new Map();
  for (const f of files) {
    let text = '';
    try {
      text = readFileSync(path.join(dir, f), 'utf8');
    } catch {
      continue;
    }
    for (const line of text.split(String.fromCharCode(10))) {
      if (!line.trim()) continue;
      let j;
      try {
        j = JSON.parse(line);
      } catch {
        continue;
      }
      if (j?.type !== 'calc') continue;
      /**
       * **B5178 —— 只统计"真实用户"**：探针自报（`probe:true`）与脚本/无头 UA 一律排除。
       *
       * 历史行大多没有 `ua`（B5177 之前的 telemetry 行不记 ua）⇒ 它们无法区分，**保留**；
       * 新行都带 `ua`，从此可以精确过滤（B5177 就是为了这件事）。
       */
      if (j?.probe === true) continue;
      if (/^(node|curl|wget|python|undici|Go-http|axios)/i.test(String(j?.ua ?? ''))) continue;
      if (/HeadlessChrome|Playwright|puppeteer/i.test(String(j?.ua ?? ''))) continue;
      const ms = Number(j?.payload?.ms);
      if (!Number.isFinite(ms) || ms <= 0) continue;
      const engine = String(j?.payload?.engine ?? '?');
      if (!byEngine.has(engine)) byEngine.set(engine, []);
      byEngine.get(engine).push(ms);
    }
  }
  return byEngine;
}

/**
 * 只在**直接执行**时跑报表；被 `import`（单测）时只导出纯函数与基线表。
 * （B5144 首版忘了这层守卫 ⇒ 锁一 import 就 `process.exit(0)`，整文件测试加载失败。）
 */
const RUN_AS_SCRIPT = Boolean(process.argv[1] && process.argv[1].split(String.fromCharCode(92)).join('/').endsWith('scripts/audit_calc_timings.mjs'));

const byEngine = RUN_AS_SCRIPT ? collect(DAYS) : new Map();
const rows = [];
for (const [engine, arr] of byEngine) {
  arr.sort((a, b) => a - b);
  const n = arr.length;
  const p50 = pct(arr, 0.5);
  const p90 = pct(arr, 0.9);
  const base = CALC_BASELINES[engine]?.p50 ?? NaN;
  rows.push({ engine, n, p50, p90, max: arr[n - 1], base, ...judgeCalcTimings({ n, p50, base }) });
}
rows.sort((a, b) => b.n - a.n);
const worst = rows.find((r) => r.verdict === 'regression') ?? rows.find((r) => r.verdict === 'drift') ?? null;

/**
 * **B5175**：服务端整盘编译耗时（`calc_perf.jsonl`）。与前端同一套判据（p50 vs 基线）。
 * 采样：`type` 无关，只看 `compileMs`；机器标识保留在文件里，不参与判定。
 */
function collectServer(days) {
  const file = path.join(process.cwd(), 'server', 'data', 'calc_perf.jsonl');
  let text = '';
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    return [];
  }
  const cutoff = Date.now() - days * 86400_000;
  const out = [];
  for (const line of text.split(String.fromCharCode(10))) {
    if (!line.trim()) continue;
    let j;
    try {
      j = JSON.parse(line);
    } catch {
      continue;
    }
    const ms = Number(j?.compileMs);
    if (!Number.isFinite(ms) || ms <= 0) continue;
    if (Number.isFinite(j?.ts) && j.ts < cutoff) continue;
    out.push(ms);
  }
  return out.sort((a, b) => a - b);
}

const serverArr = collectServer(DAYS);
const serverP50 = serverArr.length ? pct(serverArr, 0.5) : 0;
const serverJudge = judgeCalcTimings({ n: serverArr.length, p50: serverP50, base: SERVER_BASELINE.p50 });
const serverRow = {
  engine: 'server:compileFullReport(>10s 慢样本)',
  n: serverArr.length,
  p50: serverP50,
  p90: serverArr.length ? pct(serverArr, 0.9) : 0,
  max: serverArr.length ? serverArr[serverArr.length - 1] : 0,
  base: SERVER_BASELINE.p50,
  ...serverJudge,
};

if (asJson) {
  process.stdout.write(JSON.stringify({ days: DAYS, baselines: { ...CALC_BASELINES, server: SERVER_BASELINE }, rows: [...rows, serverRow] }, null, 1) + String.fromCharCode(10));
} else {
  if (rows.length === 0) {
    console.log('・ 没有 calc 读数（日志为空或全被跳过）—— 不给结论');
  } else {
    console.log(`近 ${DAYS} 天计算耗时（前端=真实用户 user_activity 的 payload.ms；服务端=calc_perf.jsonl **仅 >10s 慢样本**）：`);
    for (const r of rows) {
      const icon = r.verdict === 'regression' ? '✗' : r.verdict === 'drift' ? '⚠' : r.verdict === 'ok' ? '✓' : '·';
      console.log(`${icon} ${r.engine.padEnd(14)} n=${String(r.n).padStart(4)} p50=${String(r.p50).padStart(6)}ms p90=${String(r.p90).padStart(6)}ms max=${String(r.max).padStart(6)}ms  ${r.detail}`);
    }
    if (worst) console.log(`最值得看：${worst.engine}（${worst.verdict}）`);
    {
      const icon = serverRow.verdict === 'regression' ? '✗' : serverRow.verdict === 'drift' ? '⚠' : serverRow.verdict === 'ok' ? '✓' : '·';
      console.log(`${icon} ${serverRow.engine.padEnd(26)} n=${String(serverRow.n).padStart(4)} p50=${String(serverRow.p50).padStart(6)}ms p90=${String(serverRow.p90).padStart(6)}ms max=${String(serverRow.max).padStart(6)}ms  ${serverRow.detail}`);
    }
  }
  console.log('口径：报告型（默认 exit 0）；真实用户机器/网络是外部变量，不当门禁用。`--strict` 才会在有 regression 时 exit 1。');
}

if (RUN_AS_SCRIPT) process.exit(strict && rows.some((r) => r.verdict === 'regression') ? 1 : 0);
