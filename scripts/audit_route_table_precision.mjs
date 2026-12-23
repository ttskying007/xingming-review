/**
 * B4355 —— **路由表精度闸门**（防"catch-all 悄悄污染整张路由表"）
 *
 * 由来（B4354）：`server.ts` 末尾 `app.all('/api/*', …)`（404 处理器）曾被当成"路由证据"，
 * 编译成 `^/api/[^/]*$` ⇒ 任何单段 `/api/xxx` 都算自家路由 ⇒ 外部扫描的 `/api/config`、`/api/env`
 * 被列进「本应用路由 4xx（看是否未登录）」；且 `methodMismatch` 永不触发。
 * 这类缺陷**不报错**，只让结论变得"看起来很合理"，所以必须有机器判据。
 *
 * 判据（三条，全部可失败）：
 *  ① **未知路径必须不命中**：一组合成的、本应用绝不可能存在的路径（`/api/__probe_unknown__`、
 *     `/api/a/b/c/d/e`、`/api/calculate?x=1` 之外的随机串…）**一条都不许命中**路由表；
 *  ② **真实路由必须命中**：抽查若干确定存在的路由（含参数路由 `/api/history/:id` 的实例）；
 *  ③ **规模下限**：路由条数 ≥ 100（防止正则写坏后"表是空的但闸门绿"）。
 *
 * 用法：node scripts/audit_route_table_precision.mjs [--gate] [--json]
 *      `LWS_ROOT` 可指向 fixture（反证演练用）。
 */
import { buildAppRouteMatchers } from './lib/app_routes.mjs';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--gate', '--json']);
const unknown = argv.filter((a) => !KNOWN.has(a));
if (unknown.length) {
  console.error(`✗ 未知参数：${unknown.join(' ')}`);
  console.error('用法：node scripts/audit_route_table_precision.mjs [--gate] [--json]');
  process.exit(2);
}
const GATE = argv.includes('--gate');
const AS_JSON = argv.includes('--json');

/** 本应用**不可能**存在的路径（若命中，说明判据被 catch-all/过宽正则污染） */
const IMPOSSIBLE = [
  '/api/__probe_unknown__',
  '/api/__definitely-not-a-route__',
  '/api/a/b/c/d/e',
  '/api/zzz/yyy/xxx',
  '/api/v1/repos/search',
  '/api/actuator/env',
  '/api/sonicos/tfa',
];

/** 抽查：确定存在的路由（参数路由用实例验证） */
const MUST_MATCH = [
  ['POST', '/api/calculate'],
  ['GET', '/api/health'],
  ['POST', '/api/fengshui/yin'],
  ['GET', '/api/history/abc123'],       // 参数路由 `:id`
  ['POST', '/api/auth/login'],
];

const matchers = buildAppRouteMatchers();
const hitAny = (p) => matchers.some((m) => m.re.test(p));

const impossibleHits = IMPOSSIBLE.filter(hitAny);
const missMatches = MUST_MATCH.filter(([method, p]) => !matchers.some((m) => m.method === method && m.re.test(p)));
const tableSize = matchers.length;
const skipped = matchers.skipped ?? 0;

const evidence = {
  at: new Date().toISOString(),
  tableSize,
  wildcardSkipped: skipped,
  impossible: IMPOSSIBLE,
  impossibleHits,
  mustMatchFailures: missMatches.map(([m, p]) => `${m} ${p}`),
};
const outFile = process.env.ROUTE_PRECISION_EVIDENCE;
if (outFile) {
  const { mkdirSync, writeFileSync } = await import('node:fs');
  const path = await import('node:path');
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(evidence, null, 1), 'utf8');
}

if (AS_JSON) console.log(JSON.stringify(evidence, null, 1));
else {
  console.log(`路由表 ${tableSize} 条 ｜ 跳过通配 ${skipped} 条 ｜ 未知路径误命中 ${impossibleHits.length} ｜ 抽样漏命中 ${missMatches.length}`);
  for (const p of impossibleHits) console.log(`  ✗ 未知路径被当成路由：${p}`);
  for (const [m, p] of missMatches) console.log(`  ✗ 应有路由没命中：${m} ${p}`);
}

const bad = impossibleHits.length > 0 || missMatches.length > 0 || tableSize < 100;
if (GATE && bad) {
  console.error('\n✗ 路由表精度不达标（catch-all/正则过宽/表为空都可能）');
  process.exit(1);
}
