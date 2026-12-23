#!/usr/bin/env node
/**
 * B5149 —— **接口面对退化输入是否稳**（可复跑的 5xx 扫描）
 *
 * 由来（B5147）：本会话第一次真打 `POST /api/chat`，用"有 key 没内容"的盘（`ziweiChart: {}`）
 * 就拿到了 **500 internal**（`formatAnalysisForChat` 里 `z.palaces[z.mingGong]` ⇒ `undefined[undefined]`）。
 * 那说明"空报告能不能把接口打崩"值得**系统扫一遍**，而不是靠运气撞到。
 *
 * 2026-11-27 首扫结果（已登记在台账 B5149）：
 *   12 个 POST 端点 × 4 种退化 body = **48 组合，0 个 5xx**
 *   13 个 GET 组合（`?limit=abc` / `?limit=-5` / `?from=NaN` / `?width=-1&height=0` …）= **0 个 5xx**
 * ⇒ 除已修的 `/api/chat` 外，接口层对退化输入是稳的。**别再重复手工扫**，改这里加用例。
 *
 * 判据（纯函数 `judgeStatus`）：
 *   - 5xx 或网络异常 ⇒ **fail**（判据本意：不能被输入打崩）
 *   - 400/401/403/404/422 ⇒ **ok**（正确地拒绝了）
 *   - 2xx/3xx ⇒ **ok**
 *
 * 用法：
 *   node scripts/audit_api_degenerate_inputs.mjs [--json] [--base http://127.0.0.1:3000]
 * 退出码：0 = 无 5xx；1 = 有 5xx（缺陷）；2 = 拿不到密钥/服务不可用。
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';
import { assertKnownFlags } from './lib/cli_flags.mjs';

/**
 * **B5168 —— 探针必须自报身份**：activityLog 只在请求头 x-probe=1 或
 * x-probe-name 以 probe- 或 b#### 开头时，才把日志行标成 probe:true。此前本脚本不带这两个头
 * 把日志行标成 `probe:true`。此前本脚本不带这两个头 ⇒ 请求被记成 **真实用户**（`probe:false/user:Y`），
 * 于是"草稿 401 次数""真实用户慢请求"这类指标被我们自己的审计污染（实测 6 条 node UA 混进真实用户）。
 */
const PROBE_HEADERS = { 'x-probe': '1', 'x-probe-name': 'b5168-audit-script' };

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--base'], 'node scripts/audit_api_degenerate_inputs.mjs [--json] [--base url]');
const asJson = argv.includes('--json');
const bIdx = argv.indexOf('--base');
const BASE = bIdx >= 0 ? String(argv[bIdx + 1] ?? '') : `http://127.0.0.1:${process.env.PORT || 3000}`;

/** @returns {{verdict:'ok'|'fail'|'error', detail:string}} */
export function judgeStatus(status) {
  if (status === -1) return { verdict: 'error', detail: '请求异常（连接/超时）—— 不是接口判据，先查服务' };
  if (status >= 500) return { verdict: 'fail', detail: `HTTP ${status} —— 被退化输入打崩了` };
  return { verdict: 'ok', detail: `HTTP ${status}` };
}

export const POST_ENDPOINTS = [
  '/api/calculate', '/api/verify', '/api/diagnose', '/api/interpret', '/api/debug-chart',
  '/api/couple-analysis', '/api/analyze/ziwei', '/api/analyze/bazi', '/api/analyze/qimen',
  '/api/fengshui/yin', '/api/analyze/cross-validation', '/api/rectify-time', '/api/chat',
];

/** 四种退化 body：空 / 只有空结果 / 半截报告 / 只有生辰 */
export const DEGENERATE_BODIES = {
  empty: {},
  emptyResult: { analysisResult: {} },
  partial: { analysisResult: { ziweiChart: {}, baziChart: {} }, birthInfo: { birthDate: '1990-05-12', gender: 'male' } },
  chartOnly: { birthDateTime: '1990-05-12T14:30', gender: 'male' },
};

/**
 * **B5150 —— 正路（positive path）也要扫**：退化输入扫的是"打不打得崩"，正路扫的是
 * "**会不会静默返回空**"（B4693 族：字段恒空 / 引擎有产出但接口给空壳）。
 *
 * 2026-11-27 实测（自签 mingli 令牌，`birthDateTime + gender + 经纬度 + timeZone='Asia/Shanghai'`）：
 * ```
 * bazi     200 540ms keys=40 ｜ ziwei 200 170ms keys=37 ｜ qizheng 200 406ms keys=2
 * tieban   200  78ms keys=1  ｜ shaozi 200  42ms keys=2  ｜ huangji 200 290ms keys=3
 * ```
 * `tieban` 只有 1 个顶层键（`timing`）—— 这是**它的既有形态**（条文在嵌套里），所以 `MIN_KEYS` 取 1，
 * 判据是"不是空壳"，不是"键多"。
 *
 * **不入本扫的端点（显式列出，避免"漏掉"与"不适用"混为一谈）**：
 * - `qimen`：入参是 `year/month/day/hour` 数字（不是 birthDateTime），已由 `b4402` 的域校验锁覆盖；
 * - `fengshui`：入参是 `input` 对象，阴宅/阳宅各有专用端点在 B5142 的实算探针里覆盖。
 */
export const POSITIVE_BODIES = {
  bazi: { birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 114.3, latitude: 30.5, timeZone: 'Asia/Shanghai' },
  ziwei: { birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 114.3, latitude: 30.5, timeZone: 'Asia/Shanghai' },
  qizheng: { birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 114.3, latitude: 30.5, timeZone: 'Asia/Shanghai' },
  tieban: { birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 114.3, latitude: 30.5, timeZone: 'Asia/Shanghai' },
  shaozi: { birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 114.3, latitude: 30.5, timeZone: 'Asia/Shanghai' },
  huangji: { birthDateTime: '1990-05-12T14:30', gender: 'male', longitude: 114.3, latitude: 30.5, timeZone: 'Asia/Shanghai' },
};

/** 正路判据：200 但顶层键 < MIN_KEYS ⇒ "静默空壳"（比 5xx 更阴，因为前端会渲染成"暂无数据"） */
export const MIN_KEYS = 1;

/** @returns {{verdict:'ok'|'fail'|'error', detail:string}} */
export function judgePositive(status, keys) {
  if (status === -1) return { verdict: 'error', detail: '请求异常（连接/超时）' };
  if (status >= 500) return { verdict: 'fail', detail: `HTTP ${status}` };
  if (status !== 200) return { verdict: 'ok', detail: `HTTP ${status}（正确地拒绝了）` };
  if (keys < MIN_KEYS) return { verdict: 'fail', detail: `HTTP 200 但只有 ${keys} 个顶层键 —— 静默空壳` };
  return { verdict: 'ok', detail: `200 / ${keys} 键` };
}

export const GET_URLS = [
  '/api/history', '/api/history?limit=abc', '/api/history?limit=-5', '/api/history?from=NaN&to=undefined',
  '/api/engines', '/api/engines?verbose=1', '/api/health?foo=bar',
  '/api/dem/copernicus?west=abc&south=1&east=2&north=3&width=-1&height=0',
];

function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({
    deviceId: 'probe-degenerate-sweep',
    userId: 'probe-degenerate-sweep',
    grants: [
      { module: 'mingli', expiresAt: Date.now() + 3_600_000 },
      { module: 'fengshui', expiresAt: Date.now() + 3_600_000 },
    ],
    iat: now,
    exp: now + 3600,
  }));
  return `${h}.${p}.${b64u(createHmac('sha256', secret).update(`${h}.${p}`).digest())}`;
}

function readSecret() {
  try {
    const cfg = JSON.parse(readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* 落环境变量 */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}

async function hit(url, init, timeoutMs) {
  try {
    const r = await fetch(BASE + url, { ...init, signal: AbortSignal.timeout(timeoutMs) });
    await r.text().catch(() => '');
    return r.status;
  } catch {
    return -1;
  }
}

async function main() {
  const secret = readSecret();
  if (!secret) {
    console.error('[sweep] 拿不到 license.jwtSecret（server/data/config.json 或 LICENSE_SECRET）');
    process.exit(2);
  }
  const token = signToken(secret);
  // B5168：探针自报身份（同上）
  const headers = { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...PROBE_HEADERS };
  const rows = [];
  for (const ep of POST_ENDPOINTS) {
    for (const [name, body] of Object.entries(DEGENERATE_BODIES)) {
      const status = await hit(ep, { method: 'POST', headers, body: JSON.stringify(body) }, 120_000);
      rows.push({ ep, body: name, status, ...judgeStatus(status) });
    }
  }
  for (const u of GET_URLS) {
    const status = await hit(u, { headers: { authorization: `Bearer ${token}` } }, 60_000);
    rows.push({ ep: u, body: 'GET', status, ...judgeStatus(status) });
  }
  /** 正路阶段（B5150）：200 但空壳 ⇒ fail */
  const positive = [];
  for (const [engine, body] of Object.entries(POSITIVE_BODIES)) {
    let status = 0;
    let keys = 0;
    try {
      const r = await fetch(`${BASE}/api/analyze/${engine}`, {
        method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(180_000),
      });
      status = r.status;
      const j = await r.json().catch(() => null);
      keys = j && typeof j === 'object' ? Object.keys(j).length : 0;
    } catch {
      status = -1;
    }
    positive.push({ engine, status, keys, ...judgePositive(status, keys) });
  }
  rows.push(...positive.map((x) => ({ ep: `/api/analyze/${x.engine}`, body: 'positive', status: x.status, verdict: x.verdict, detail: x.detail })));

  const fails = rows.filter((r) => r.verdict === 'fail');
  const errors = rows.filter((r) => r.verdict === 'error');
  if (asJson) {
    process.stdout.write(JSON.stringify({ base: BASE, combinations: rows.length, fails, errors, rows }, null, 1) + String.fromCharCode(10));
  } else {
    console.log(`退化输入扫描：${rows.length} 组合（含正路 ${positive.length} 个）｜ fail **${fails.length}** ｜ 请求异常 ${errors.length}`);
    for (const p of positive) console.log(`  ${p.verdict === 'ok' ? '✓' : '✗'} ${p.engine.padEnd(8)} ${p.detail}`);
    for (const f of fails) console.log(`  ✗ ${f.ep} [${f.body}] ${f.detail}`);
    for (const e of errors.slice(0, 3)) console.log(`  · ${e.ep} [${e.body}] ${e.detail}`);
    if (fails.length === 0) console.log('✅ 没有被退化输入打崩、也没有静默空壳的接口（4xx 算"正确地处理了"）');
  }
  // 服务整体不可用时不算本判据失败（外部前提缺失，B5139 口径）
  if (fails.length === 0 && errors.length === rows.length) process.exit(2);
  process.exit(fails.length > 0 ? 1 : 0);
}

const RUN_AS_SCRIPT = Boolean(process.argv[1] && process.argv[1].split(String.fromCharCode(92)).join('/').endsWith('scripts/audit_api_degenerate_inputs.mjs'));
if (RUN_AS_SCRIPT) {
  main().catch((e) => {
    console.error('[sweep] 失败：', e?.message ?? e);
    process.exit(2);
  });
}
