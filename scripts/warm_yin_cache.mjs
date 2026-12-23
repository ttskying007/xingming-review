#!/usr/bin/env node
/**
 * B5142 —— **一次阴宅实算，同时点亮 4 条"永远 na"的观测项**（B5141 的同类推广）
 *
 * B5141 之后巡检仍剩这些 `na`（本机实测）：
 *   `cache_no_traffic  fengshui`（缓存从没被请求）
 *   `yin_worker_idle`（阴宅 worker 从未处理过请求）
 *   `satellite_index_unreported`（worker 没跑过阴宅任务 ⇒ 未自报）
 *   `yin_slow_insufficient`（要 ≥3 条**真实用户**慢请求 —— 这条**本脚本解决不了**，如实保留）
 * 前三条只需要**一次真的阴宅分析**。这就是本脚本要做的事。
 *
 * 判据（纯函数 `judgeYinWarm`，按**增量**，不复用绝对值）：
 *   - `fengshui.requests` 增加 ⇒ **ok**，并报告 `yinWorker` / `satelliteIndex` 是否随之自报；
 *   - 上游不可用（DEM 双源 502/503）⇒ **skip**（B5139 口径：外部依赖不该让本仓判据变红）；
 *   - 其它失败（401/403/400）⇒ **fail**（通道/授权真有问题）。
 *
 * 用法：
 *   node scripts/warm_yin_cache.mjs [--json] [--base http://127.0.0.1:3000]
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
assertKnownFlags(argv, ['--json', '--base'], 'node scripts/warm_yin_cache.mjs [--json] [--base url]');
const asJson = argv.includes('--json');
const baseIdx = argv.indexOf('--base');
const BASE = baseIdx >= 0 ? String(argv[baseIdx + 1] ?? '') : `http://127.0.0.1:${process.env.PORT || 3000}`;

/** 秦始皇陵一带：DEM 双源历史可用（B5104/B5128 的实测区） */
const LAT = 34.3836;
const LNG = 109.2734;
const RADIUS_KM = 2;

/**
 * 纯判据（可单测，不依赖网络）。
 * @param {{requests:number}} beforeFengshui
 * @param {{requests:number}} afterFengshui
 * @param {number} status `/api/fengshui/yin` 的 HTTP 状态
 * @param {string} bodyText 响应体（前几百字，用于区分"上游不可用"与"我们坏了"）
 */
export function judgeYinWarm(beforeFengshui, afterFengshui, status, bodyText) {
  const dReq = Number(afterFengshui?.requests ?? 0) - Number(beforeFengshui?.requests ?? 0);
  if (status >= 200 && status < 300 && dReq > 0) {
    return { verdict: 'ok', code: 'fengshui_cache_judged', detail: `fengshui 缓存 requests +${dReq} —— 命中率从此可判`, dReq };
  }
  if (status === 502 || status === 503) {
    return {
      verdict: 'skip', code: 'upstream_unavailable',
      detail: `HTTP ${status}（DEM/上游不可用）—— 外部依赖，不据此判本仓（B5139 口径）：${String(bodyText ?? '').slice(0, 80)}`,
      dReq,
    };
  }
  if (status >= 200 && status < 300 && dReq === 0) {
    return { verdict: 'skip', code: 'no_traffic_reached', detail: '请求 2xx 但 fengshui 缓存计数没动 —— 走了别的路径/被缓存中间层挡了', dReq };
  }
  return {
    verdict: 'fail', code: 'request_rejected',
    detail: `HTTP ${status}（通道/授权问题）：${String(bodyText ?? '').slice(0, 120)}`,
    dReq,
  };
}

function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({
    deviceId: 'probe-warm-yin-cache',
    userId: 'probe-warm-yin-cache',
    grants: [{ module: 'fengshui', expiresAt: Date.now() + 3_600_000 }],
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

async function main() {
  const secret = readSecret();
  if (!secret) {
    console.error('[warm-yin] 拿不到 license.jwtSecret ⇒ 无法签发探针令牌');
    process.exit(2);
  }
  const token = signToken(secret);
  const health = async () => {
    const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(15_000) });
    return r.ok ? r.json() : {};
  };
  const before = (await health()).caches?.fengshui ?? { requests: 0 };
  const cosLat = Math.cos((LAT * Math.PI) / 180);
  const bbox = [
    LNG - RADIUS_KM / (111 * cosLat), LAT - RADIUS_KM / 111,
    LNG + RADIUS_KM / (111 * cosLat), LAT + RADIUS_KM / 111,
  ];
  let status = 0;
  let text = '';
  try {
    const r = await fetch(`${BASE}/api/fengshui/yin`, {
      method: 'POST',
      // B5168：探针自报身份（同上）
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...PROBE_HEADERS },
      body: JSON.stringify({ latitude: LAT, longitude: LNG, radiusKm: RADIUS_KM, bbox }),
      signal: AbortSignal.timeout(300_000),
    });
    status = r.status;
    text = await r.text();
  } catch (e) {
    // 超时/连接失败：当作上游不可用（析出可用 vs 本仓问题见 detail）
    status = 0;
    text = String(e?.message ?? e);
  }
  const afterH = await health();
  const after = afterH.caches?.fengshui ?? { requests: 0 };
  const j = judgeYinWarm(before, after, status, text);
  if (asJson) {
    process.stdout.write(JSON.stringify({
      base: BASE, status, ...j,
      yinWorker: afterH.yinWorker ?? null,
      satelliteIndex: afterH.satelliteIndex ?? null,
    }, null, 1) + String.fromCharCode(10));
  } else {
    const icon = j.verdict === 'ok' ? '✓' : j.verdict === 'fail' ? '✗' : '·';
    console.log(`${icon} [${j.code}] ${j.detail}`);
  }
  process.exit(j.verdict === 'fail' ? 1 : 0);
}

if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/warm_yin_cache.mjs')) {
  main().catch((e) => {
    console.error('[warm-yin] 失败：', e?.message ?? e);
    process.exit(2);
  });
}
