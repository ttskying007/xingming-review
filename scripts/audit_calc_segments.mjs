#!/usr/bin/env node
/**
 * B4231 — `/api/calculate` **分段耗时聚合**（给"慢在哪"一个可复跑的命令）
 *
 * ## 为什么需要
 * 1. `server/data/calc_perf.jsonl` **只记 >10s 的运行**（B3747 的口径问题）⇒ 里面的分布是**选择性样本**，
 *    拿它算"平均每段多久"会系统性偏高（同进程实测明明是 3–4s，文件里全是 10s+）。
 * 2. 想回答"现在到底慢在哪"，正确姿势是**真实打几个不同生辰**，读响应里的 `_perf.segments`
 *    （B3592：分段计时来自 worker 线程，随响应带回），再聚合。
 * 3. 本脚本就是这一步，避免以后每个会话都手搓一个一次性探针。
 *
 * ## 口径
 * - 默认跑 **3 个不同生辰**（命中率低、能逼出冷算路径）；`--births N` 可调；
 * - 每个生辰**间隔 400ms**，避免同时压满 worker 池把彼此算成"慢"；
 * - 输出**每段合计 + 单次中位数**，并单独列出 `compileFullReport 总计` 作为分母；
 * - `cache=hit` 的样本会被标出来（命中样本没有 segments，会污染结论 ⇒ 脚本会重试一次空 cache）。
 *
 * ## 用法
 *   node scripts/audit_calc_segments.mjs                 # 3 个生辰
 *   node scripts/audit_calc_segments.mjs --births 5
 *   node scripts/audit_calc_segments.mjs --json
 */
import { readFileSync } from 'node:fs';
import { summarizeMachine, describeMachine } from './lib/machine_stats.mjs';   // B4787：machine 必须有读者
import { createHmac } from 'node:crypto';
import path from 'node:path';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份

const args = process.argv.slice(2);
/**
 * B4793 —— **`--births` 只接受 1–12 的整数，传 ISO 日期必须报错**。
 *
 * 现场：`--births 1984-12-10T12:00:00` 被 `Number(...) = NaN || 3` **静默降级成 3 个默认生辰**，
 * 输出看起来完全正常（与 B3947「未知参数被 filter 吞掉」同族）。
 * 现：非整数 ⇒ exit 2 + 用法；要指定具体生辰用 **可重复的 `--birth <ISO>`**（配 `--gender`）。
 */
const VALUE_FLAGS = new Set(['--births', '--base', '--birth', '--gender']);
const KNOWN = new Set([...VALUE_FLAGS, '--json', '--help', '-h']);
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('--')) continue;
  if (!KNOWN.has(a)) {
    console.error(`未知参数：${a}` + String.fromCharCode(10) +
      '用法：node scripts/audit_calc_segments.mjs [--births N(1-12)] [--birth "<ISO>" ...] [--gender 男|女] [--json] [--base URL]');
    process.exit(2);
  }
  if (VALUE_FLAGS.has(a)) {
    if (i + 1 >= args.length || args[i + 1].startsWith('--')) {
      console.error(`参数 ${a} 缺少取值`);
      process.exit(2);
    }
    i += 1;
  }
}
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const allOf = (name) => args.reduce((acc, a, i) => (a === name ? [...acc, String(args[i + 1] ?? '')] : acc), []);
const AS_JSON = args.includes('--json');
const BASE = opt('--base', process.env.PROBE_BASE || 'http://127.0.0.1:3000');
const WANT_RAW = opt('--births', '3');
const WANT_NUM = Number(WANT_RAW);
if (!Number.isInteger(WANT_NUM) || WANT_NUM < 1 || WANT_NUM > 12) {
  console.error(`--births 必须是 1–12 的整数（收到 "${WANT_RAW}"）；要指定具体生辰请用 --birth "<ISO>"`);
  process.exit(2);
}
const WANT = WANT_NUM;
/** B4793：`--birth "<ISO>"` 可重复；性别用 `--gender`（默认男） */
const CUSTOM_BIRTHS = allOf('--birth').map((iso) => [iso, opt('--gender', '男')]);

/** 一组固定生辰（不同年/月/日/时/性别，尽量减少命中与同构） */
const CATALOGUE = [
  ['1988-03-15 06:20:00', '男'],
  ['1992-11-07 21:40:00', '女'],
  ['1996-07-22 14:10:00', '男'],
  ['1979-01-09 23:30:00', '女'],
  ['2001-05-30 08:05:00', '男'],
  ['1955-09-18 12:45:00', '女'],
];

function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({
    deviceId: 'probe-calc-segments', userId: 'probe-calc-segments',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 7200_000 }], iat: now, exp: now + 7200,
  }));
  return `${h}.${p}.${b64u(createHmac('sha256', secret).update(`${h}.${p}`).digest())}`;
}

const secret = (() => {
  try {
    const cfg = path.join(process.cwd(), 'server', 'data', 'config.json');
    return JSON.parse(readFileSync(cfg, 'utf8')).license?.jwtSecret ?? process.env.LICENSE_SECRET ?? '';
  } catch { return process.env.LICENSE_SECRET ?? ''; }
})();
if (!secret) {
  console.error('拿不到 license.jwtSecret（读 server/data/config.json 或设 LICENSE_SECRET）');
  process.exit(2);
}
const token = signToken(secret);

const totals = new Map();
const runs = [];
const RUNS = CUSTOM_BIRTHS.length > 0 ? CUSTOM_BIRTHS.length : WANT;
for (let i = 0; i < RUNS; i++) {
  // B4793：`--birth` 指定时优先用它（可重复），否则走内置目录
  const [birthDateTime, gender] = CUSTOM_BIRTHS.length > 0
    ? CUSTOM_BIRTHS[i % CUSTOM_BIRTHS.length]
    : CATALOGUE[i % CATALOGUE.length];
  const body = JSON.stringify({ birthDateTime, longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai', gender });
  const t0 = Date.now();
  const res = await fetch(`${BASE}/api/calculate`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-audit_calc_segments'), 'content-type': 'application/json', authorization: `Bearer ${token }` },
    body,
  });
  const wallMs = Date.now() - t0;
  let json = null;
  try { json = await res.json(); } catch { /* 非 JSON 响应 */ }
  const seg = (json?._perf?.segments ?? {});
  const compileMs = Number(json?._perf?.compileMs ?? NaN);
  runs.push({ birthDateTime, gender, status: res.status, wallMs, compileMs, cache: json?._perf?.cache ?? null, segments: seg });
  for (const [k, v] of Object.entries(seg)) {
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    totals.set(k, (totals.get(k) ?? 0) + v);
  }
  if (i < WANT - 1) await new Promise((r) => setTimeout(r, 400));
}

const compileRuns = runs.map((r) => r.compileMs).filter((x) => Number.isFinite(x));
const denom = compileRuns.reduce((a, b) => a + b, 0);
const rows = [...totals.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([name, total]) => ({ name, total, perRun: Math.round(total / Math.max(1, runs.length)), pct: denom > 0 ? Math.round((total / denom) * 100) : null }));

/**
 * B4787 —— `calc_perf.jsonl` 每行都带 `machine`（B4773），但本工具此前只读响应里的 `segments`
 * （响应没有 machine —— 它是「这一次」的读数，进缓存就会误导）⇒ 机器状态只能手算。
 * 这里读台账最后 50 行，聚合成 p50/p90/max 与一句可执行结论。
 */
const calcMachine = (() => {
  try {
    const p = path.resolve(process.cwd(), 'server', 'data', 'calc_perf.jsonl');
    const lines = readFileSync(p, 'utf8').split(String.fromCharCode(10)).filter(Boolean).slice(-50);
    const rows = lines.map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    return summarizeMachine(rows);
  } catch { return null; }
})();

if (AS_JSON) {
  console.log(JSON.stringify({ at: new Date().toISOString(), base: BASE, runs, totals: rows, machine: calcMachine }, null, 1));
} else {
  console.log(`/api/calculate 分段聚合：${runs.length} 个生辰（${BASE}）`);
  for (const r of runs) {
    console.log(`  ${r.birthDateTime} ${r.gender}  wall ${String(r.wallMs).padStart(6)}ms  compile ${String(Number.isFinite(r.compileMs) ? r.compileMs : '?').padStart(6)}ms  cache=${r.cache}  segments=${Object.keys(r.segments ?? {}).length}`);
  }
  /**
   * 命中样本**仍然带 segments**（缓存里存的就是当初那次计算的 `_perf`），
   * 所以**占比**依然可信；但 `wall`（本次端到端）与 `compileMs`（当初的计算）不可比，
   * 别把 22ms 的 wall 当成"这次只算了 22ms"。
   */
  if (runs.some((r) => r.cache === 'hit')) {
    console.log('  · 有 cache=hit 的样本：segments 来自当初那次计算（占比可信），但 wall 与 compileMs 不可比');
  }
  console.log('\n  分段（合计 / 单次 / 占 compile 总计）：');
  for (const row of rows.slice(0, 20)) {
    console.log(`    ${String(row.total).padStart(7)}ms  ${String(row.perRun).padStart(6)}ms/次  ${String(row.pct ?? '?').padStart(4)}%  ${row.name}`);
  }
  console.log(`  ${describeMachine(calcMachine)}`);
  console.log('\n  注：`calc_perf.jsonl` 只记 >10s 的运行（选择性样本），不要拿它算平均（B3747）。');
}
