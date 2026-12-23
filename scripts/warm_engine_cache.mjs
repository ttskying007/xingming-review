#!/usr/bin/env node
/**
 * B5141 —— **把 `engine` 缓存从"结构性 na"变成"真判据"**（B5140 的直接后续）
 *
 * 由来（B5140 实测）：巡检一直报
 * `缓存 engine：本进程还没有请求（hits/req 0/0）—— 无法判定命中率`，
 * 而我们的任何命令都造不出流量：`/api/calculate` 未登录 401、探针账号登录后 **403 未持有模块授权**。
 * 也就是说这条"缓存命中率"判据在本机**永远得不到结论** —— 一个永远不判的判据等于没有判据。
 *
 * 做法（复用既有存活能力，不新增后门）：仓库里早已有"**自签令牌 + `grants:[{module:'mingli'}]`**"
 * 的探针写法（`scripts/audit_calc_segments.mjs` 的 `signToken`）。这里用它做**两次相同**的
 * `/api/calculate`：
 *   - 第 1 次：冷算（写缓存）；
 *   - 第 2 次：应命中缓存（`hits` 增加、`requests` 增加）。
 *
 * 判据：
 *   - `requests>=2 && hits>=1` ⇒ **ok**（缓存真的在工作）
 *   - `requests>=2 && hits===0` ⇒ **fail**（真的有流量却不命中 ⇒ 缓存键不稳定，B4309 同族）
 *   - `requests===0`             ⇒ **skip**（请求没到：鉴权/端口/服务未起 —— 先修通道，不下缓存结论）
 *
 * 用法：
 *   node scripts/warm_engine_cache.mjs                 # 默认 http://127.0.0.1:3000
 *   node scripts/warm_engine_cache.mjs --base http://127.0.0.1:3000 --json
 *
 * 注意：**必须 `--noproxy` 等价的直连**（node 的 fetch 默认不吃 `HTTP_PROXY`，curl 会）；
 * 本脚本用 node fetch，故不受系统代理影响。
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
assertKnownFlags(argv, ['--json', '--base'], 'node scripts/warm_engine_cache.mjs [--json] [--base url]');
const asJson = argv.includes('--json');
const baseArg = argv.indexOf('--base');
const BASE = baseArg >= 0 ? String(argv[baseArg + 1] ?? '') : `http://127.0.0.1:${process.env.PORT || 3000}`;

/**
 * **判据抽成纯函数**（可单测，不依赖服务）：给前后两次 stats，给出结论。
 * @param {{requests:number,hits:number,size:number}} before
 * @param {{requests:number,hits:number,size:number}} after
 */
export function judgeCacheWarm(before, after) {
  const dReq = Number(after?.requests ?? 0) - Number(before?.requests ?? 0);
  const dHit = Number(after?.hits ?? 0) - Number(before?.hits ?? 0);
  if (dReq <= 0) {
    return {
      verdict: 'skip',
      code: 'no_traffic_reached',
      detail: `两次 /api/calculate 后 engine 缓存 requests 仍是 ${Number(after?.requests ?? 0)}`
        + `（基线 ${Number(before?.requests ?? 0)}）—— 请求没到，先查鉴权/端口/服务`,
      dReq, dHit,
    };
  }
  if (dHit <= 0) {
    return {
      verdict: 'fail',
      code: 'no_hit_with_traffic',
      detail: `有 ${dReq} 次请求却 0 命中（size=${Number(after?.size ?? 0)}）—— 缓存键不稳定或写入被跳过`
        + `（同 B4309 星历缓存"键不稳定"族）`,
      dReq, dHit,
    };
  }
  return {
    verdict: 'ok',
    code: 'cache_working',
    detail: `requests +${dReq} / hits +${dHit}（size=${Number(after?.size ?? 0)}）—— 缓存真的在工作`,
    dReq, dHit,
  };
}

function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify({
    deviceId: 'probe-warm-engine-cache',
    userId: 'probe-warm-engine-cache',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 3_600_000 }],
    iat: now,
    exp: now + 3600,
  }));
  return `${h}.${p}.${b64u(createHmac('sha256', secret).update(`${h}.${p}`).digest())}`;
}

function readSecret() {
  try {
    const cfg = JSON.parse(readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    const s = cfg?.license?.jwtSecret;
    if (s) return String(s);
  } catch { /* 落到环境变量 */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}

const health = async () => {
  const r = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`/api/health → HTTP ${r.status}`);
  return r.json();
};

async function main() {
  const secret = readSecret();
  if (!secret) {
    console.error('[warm] 拿不到 license.jwtSecret（server/data/config.json 或 LICENSE_SECRET）⇒ 无法签发探针令牌');
    process.exit(2);
  }
  const token = signToken(secret);
  const before = (await health()).caches?.engine ?? { requests: 0, hits: 0, size: 0 };
  const body = { birthDateTime: '1990-05-12T14:30', gender: 'male' };
  const post = () => fetch(`${BASE}/api/calculate`, {
    method: 'POST',
    // B5168：**探针必须自报身份** —— 否则本脚本的请求会被记成 `probe:false / user=Y` 的真实用户
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, ...PROBE_HEADERS },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(180_000),
  });
  const r1 = await post();
  if (!r1.ok) {
    const txt = await r1.text().catch(() => '');
    console.error(`[warm] 第 1 次 /api/calculate → HTTP ${r1.status} ${txt.slice(0, 160)}`);
    process.exit(2);
  }
  const r2 = await post();
  if (!r2.ok) {
    const txt = await r2.text().catch(() => '');
    console.error(`[warm] 第 2 次 /api/calculate → HTTP ${r2.status} ${txt.slice(0, 160)}`);
    process.exit(2);
  }
  const after = (await health()).caches?.engine ?? { requests: 0, hits: 0, size: 0 };
  const j = judgeCacheWarm(before, after);
  if (asJson) {
    process.stdout.write(JSON.stringify({ base: BASE, before, after, ...j }, null, 1) + String.fromCharCode(10));
  } else {
    const icon = j.verdict === 'ok' ? '✓' : j.verdict === 'fail' ? '✗' : '·';
    console.log(`${icon} [${j.code}] ${j.detail}`);
  }
  process.exit(j.verdict === 'fail' ? 1 : 0);
}

// 直接执行时才跑（被 import 时只导出纯函数，便于单测）
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/warm_engine_cache.mjs')) {
  main().catch((e) => {
    console.error('[warm] 失败：', e?.message ?? e);
    process.exit(2);
  });
}
