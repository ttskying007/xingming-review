#!/usr/bin/env node
/**
 * B5155 —— **未鉴权访问矩阵**：每个路由都要有一个"该不该公开"的结论
 *
 * 由来：B5119 只是把「后台端点清单」与代码对拍（**清单文本** vs `createAuthGuard` 出现与否）；
 * 但"某个端点真的在无 token 时返回 200"这件事，只有**真发一次请求**才知道。
 *
 * 做法：
 * 1. 从 `server/routes/*.ts` + `server.ts` 枚举全部路由（正则，见 `enumerateRoutes`）；
 * 2. **不带 Authorization** 逐个请求（`:` 参数替换成 `x`，非 GET 带 `{}` body）；
 * 3. 按状态分类：`401/403` ⇒ 有守卫；`404` ⇒ 未挂载/功能关闭；`400` ⇒ 参数先于守卫（需人工看）；
 *    `2xx` ⇒ **公开可达** ⇒ 必须出现在 `PUBLIC_ALLOW` 白名单里，否则判红；`429` ⇒ 被限流（要放慢）；
 * 4. 输出：每类计数 + 公开清单 + 未登记的红项。
 *
 * **为什么默认放这么慢（B5155 现场）**：本矩阵**故意发大量未鉴权请求**，而 `server/middleware/auth_throttle.ts`
 * 的规则是「同一 IP 60 秒内 20 个 401 ⇒ 封禁 **10 分钟**」⇒ 一次性打 118 个路由 = **把自己的 IP 封了**，
 * 后面 107 个全是 `429 {"error":"Too Many Requests"}`（第一版就是这样，矩阵全是假的）。
 * 所以 `--gap` 默认 **4200ms**（≈14 次/分钟 < 20），全量 118 个路由约 **8–9 分钟**；
 * 想更快就用 `--limit N` 分段跑（每段之间**必须等 60 秒**以上，否则又会累加 401）。
 *
 * 用法：
 *   node scripts/audit_route_auth_matrix.mjs [--json] [--gap 4200] [--limit N] [--base url]
 * 退出码：0 = 无未登记的公开端点；1 = 有；2 = 服务不可用 / 被限流（结论不可信）。
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

/** **B5168**：探针自报身份（x-probe/x-probe-name）—— 118 条请求不许混进真实用户统计 */
const PROBE_HEADERS = { 'x-probe': '1', 'x-probe-name': 'b5168-auth-matrix' };

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--gap', '--limit', '--base'], 'node scripts/audit_route_auth_matrix.mjs [--json] [--gap ms] [--limit N] [--base url]');
const asJson = argv.includes('--json');
const gIdx = argv.indexOf('--gap');
const GAP = gIdx >= 0 ? Math.max(0, Number(argv[gIdx + 1]) || 0) : 4200;
const lIdx = argv.indexOf('--limit');
const LIMIT = lIdx >= 0 ? Math.max(1, Number(argv[lIdx + 1]) || 0) : 0;
const bIdx = argv.indexOf('--base');
const BASE = bIdx >= 0 ? String(argv[bIdx + 1] ?? '') : `http://127.0.0.1:${process.env.PORT || 3000}`;

/**
 * **允许匿名访问的端点**（每条都要能说出"为什么"）。
 * 判据是"不登录也能拿到东西"，不是"方便"。
 */
export const PUBLIC_ALLOW = {
  '/api/health': '健康探针（巡检/自证要用；只暴露计数与状态，B5154 已验无密钥回显）',
  '/api/engines': '引擎清单（静态能力声明，无用户数据）',
  '/api/content': '公告/文案（前台首屏渲染需要，运营内容）',
  '/api/version': '版本信息（客户端判更新）',
  '/api/auth': '登录/注册/兑换入口本身（未登录用户的唯一通路）',
  '/api/license': '模块授权查询/兑换（登录墙之前也要能查"我有没有这个模块"）',
  '/api/admin/login': '后台登录入口本身',
  '/api/telemetry': '前端行为采集（无鉴权设计；只写入日志）',
  '/api/tiles': '地图瓦片代理（前台地图必需，独立 600/min 限额）',
  '/api/dem': 'DEM 高程代理（前台地形必需；出站唯一通道在服务端）',
  '/api/geo': '地理代理（前台地图必需；出站唯一通道在服务端）',
  '/api/imagery': '影像分析代理（前台卫星必需）',
  '/api/ops/3d-selfcheck': '3D 自证上报（本机进程自调用，用于巡检）',
  '/api/input-draft': '输入草稿（未登录也允许，冲突提示用；B5119 记过 401 提示）',
  '/api/customer-profile': '客户资料查询（router 级 profileGuard 用 X-Profile-Token 鉴权，不走 JWT）',
  '/api/knowledge': '知识库识别（同 profileGuard）',
};

/** 路由是否在白名单里（按**前缀**匹配，`/api/auth/login` 由 `/api/auth` 覆盖） */
export function isAllowedPublic(url) {
  const clean = url.split('?')[0].replace(/:[\w]+/g, 'x');
  return Object.keys(PUBLIC_ALLOW).some((p) => clean === p || clean.startsWith(`${p}/`));
}

/**
 * @param {number} status
 * @param {string} [url] 用于把"公开但需要参数"的端点与"守卫前校验"区分开
 * @returns {'guarded'|'not-mounted'|'param-before-guard'|'public'|'public-needs-params'|'not-implemented'|'rate-limited'|'error'|'server-error'}
 */
export function classifyStatus(status, url) {
  if (status === -1) return 'error';
  if (status === 429) return 'rate-limited';
  /**
   * **B5160 —— 501 不是崩溃，是"明确表示未实现"。**
   *
   * 现场（首次全量矩阵，2026-11-27）：`POST /api/license/pay/wechat` 与 `/pay/alipay` 返回
   * **501**，而代码里写着"微信官方支付通道尚未开通，请使用兑换码" —— **故意的、带解释的拒绝**。
   * 把它算成 5xx-red 会让"诚实说明没做"和"真的炸了"无法区分（B5139 同一条口径）。
   */
  if (status === 501) return 'not-implemented';
  if (status >= 500) return 'server-error';
  if (status === 401 || status === 403) return 'guarded';
  if (status === 404) return 'not-mounted';
  /**
   * **B5160**：`400` 要看它是不是白名单里的公开端点。
   * 公开端点（DEM/geo/tiles 等）本来就不需要登录，探针不带参数自然 400 ——
   * 那时它是 `public-needs-params`，**不是**"守卫之前的参数校验"。
   */
  if (status === 400 || status === 422) {
    return url && isAllowedPublic(url) ? 'public-needs-params' : 'param-before-guard';
  }
  if (status >= 200 && status < 300) return 'public';
  if (status >= 300 && status < 400) return 'redirect';
  return 'other';
}

/** 从源码枚举路由（导出便于单测/复用） */
export function enumerateRoutes(root = process.cwd()) {
  const out = [];
  const dir = path.join(root, 'server', 'routes');
  let files = [];
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
  } catch { /* 目录缺失 */ }
  for (const f of files) {
    let src = '';
    try {
      src = readFileSync(path.join(dir, f), 'utf8');
    } catch {
      continue;
    }
    for (const m of src.matchAll(/\w*[Rr]outer\.(get|post|put|delete)\(\s*['"`]([^'"`]+)/g)) {
      out.push({ file: f, method: m[1].toUpperCase(), path: m[2] });
    }
  }
  let srv = '';
  try {
    srv = readFileSync(path.join(root, 'server.ts'), 'utf8');
  } catch { /* 无入口 */ }
  for (const m of srv.matchAll(/app\.(get|post|put|delete)\(\s*"(\/api\/[^"]+)"/g)) {
    out.push({ file: 'server.ts', method: m[1].toUpperCase(), path: m[2] });
  }
  // 去重（同 method+path 只测一次）
  const seen = new Set();
  return out.filter((r) => {
    const k = `${r.method} ${r.path}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

async function main() {
  const allRoutes = enumerateRoutes();
  const routes = LIMIT > 0 ? allRoutes.slice(0, LIMIT) : allRoutes;
  if (routes.length === 0) {
    console.error('[matrix] 枚举不到路由 —— 路径或正则异常');
    process.exit(2);
  }
  const rows = [];
  for (const r of routes) {
    const url = r.path.replace(/:[\w]+/g, 'x');
    let status = -1;
    try {
      // B5168：探针自报身份（否则 118 条审计请求会被记成真实用户）
      const init = { method: r.method, headers: { ...PROBE_HEADERS }, signal: AbortSignal.timeout(20_000) };
      if (r.method !== 'GET') {
        init.body = '{}';
        init.headers = { ...PROBE_HEADERS, 'content-type': 'application/json' };
      }
      const res = await fetch(BASE + url, init);
      status = res.status;
      await res.text().catch(() => '');
    } catch {
      status = -1;
    }
    rows.push({ ...r, url, status, verdict: classifyStatus(status, url) });
    if (GAP > 0) await new Promise((res) => setTimeout(res, GAP));
  }
  const counted = (v) => rows.filter((r) => r.verdict === v);
  const rateLimited = counted('rate-limited');
  const publics = counted('public');
  const unlisted = publics.filter((r) => !isAllowedPublic(r.url));
  const beforeGuard = counted('param-before-guard');
  const publicNeedsParams = counted('public-needs-params');
  const notImplemented = counted('not-implemented');
  const serverErrors = counted('server-error');
  const out = {
    base: BASE,
    gapMs: GAP,
    total: rows.length,
    enumerated: LIMIT > 0 ? `${rows.length}/${allRoutes.length}` : String(allRoutes.length),
    counts: {
      guarded: counted('guarded').length,
      public: publics.length,
      unlistedPublic: unlisted.length,
      notMounted: counted('not-mounted').length,
      paramBeforeGuard: beforeGuard.length,
      publicNeedsParams: publicNeedsParams.length,
      notImplemented: notImplemented.length,
      rateLimited: rateLimited.length,
      serverError: serverErrors.length,
      error: counted('error').length,
      redirect: counted('redirect').length,
      other: counted('other').length,
    },
    others: counted('other').concat(counted('redirect')).map((r) => r.method + ' ' + r.url + ' → ' + r.status),
    unlisted: unlisted.map((r) => `${r.method} ${r.url} (${r.file})`),
    paramBeforeGuard: beforeGuard.map((r) => `${r.method} ${r.url} (${r.file})`),
    serverErrors: serverErrors.map((r) => `${r.method} ${r.url} → ${r.status}`),
    publicEndpoints: publics.map((r) => r.url),
  };
  if (asJson) process.stdout.write(JSON.stringify(out, null, 1) + String.fromCharCode(10));
  else {
    const c = out.counts;
    console.log(`未鉴权访问矩阵：${out.total} 个路由（gap ${GAP}ms）｜ 有守卫 ${c.guarded} ｜ 公开 ${c.public}`
      + `（**未登记 ${c.unlistedPublic}**）｜ 公开但需参数 ${c.publicNeedsParams} ｜ 未挂载 ${c.notMounted}`
      + ` ｜ 未实现 501 ${c.notImplemented} ｜ 守卫前校验 ${c.paramBeforeGuard} ｜ 429 ${c.rateLimited} ｜ 5xx ${c.serverError}`
      + ` ｜ 3xx ${c.redirect} ｜ 其它 ${c.other}`);
    for (const x of out.unlisted) console.log(`  ✗ 未登记的公开端点：${x}`);
    for (const x of out.serverErrors) console.log(`  ✗ 5xx：${x}`);
    if (c.rateLimited > 0) console.log(`  ⚠ 有 ${c.rateLimited} 个路由被限流（429）—— 结论不完整，请加大 --gap`);
    if (c.unlistedPublic === 0 && c.serverError === 0) console.log('✅ 没有"未经登记就公开"的端点');
  }
  if (rateLimited.length > 0 || counted('error').length === rows.length) process.exit(2);
  process.exit(unlisted.length > 0 || serverErrors.length > 0 ? 1 : 0);
}

const RUN_AS_SCRIPT = Boolean(process.argv[1] && process.argv[1].split(String.fromCharCode(92)).join('/').endsWith('scripts/audit_route_auth_matrix.mjs'));
if (RUN_AS_SCRIPT) {
  main().catch((e) => {
    console.error('[matrix] 失败：', e?.message ?? e);
    process.exit(2);
  });
}
