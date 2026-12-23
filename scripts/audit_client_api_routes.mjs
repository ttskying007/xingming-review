/**
 * B3521 — 「前端调用的 /api 路径」与「服务端注册的路由」对账
 *
 * 动机：今晚连续修了 5 个「看起来存在、实际不可用」的端点（413/冻站/故障转移），
 * 都是**运行时**才暴露。于是做一次静态对账：前端 `fetch('/api/…')` 的每个路径，
 * 服务端是否真的注册了（含 `/api/content/:key` 这类参数路由与 `app.use('/api/admin', …)` 这种挂载前缀）。
 *
 * 输出：`docs/evidence/_tmp_b3521_api_route_audit.json`
 * 判据：`unmatched` 必须为空（否则就是「用户点了必然 404」的死调用）。
 */
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据路径可覆盖   // B5118：先剥注释，否则注释里的 `/api/health.caches` 会被当成路由

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
};

// ① 前端调用点
const clientPaths = new Map();   // path -> 首个文件
for (const f of walk('src')) {
  /**
   * B5118 —— **先剥注释**。原版对着原文正则抽 `/api/...`，于是注释里的
   * “`/api/health.ephemerisCache` / `/api/health.caches` / `/api/health.satelliteIndex`”
   * （那是 **health 响应里的字段路径**，不是 HTTP 路由）被当成 3 个未注册端点 ⇒ `ok:false`，
   * 于这个审计**永远红**、也就永远没人把它接进闸门。
   */
  const src = stripCommentLines(readFileSync(f, 'utf8'));
  for (const m of src.matchAll(/['"`](\/api\/[A-Za-z0-9_\-./]*?)['"`]/g)) {
    const path = m[1].split('?')[0];
    if (path === '/api/' || path.length < 6) continue;
    if (!clientPaths.has(path)) clientPaths.set(path, f);
  }
}

// ② 服务端注册
const serverFiles = ['server.ts', ...walk('server/routes').filter((f) => !f.includes('/data/'))];
let server = '';
for (const f of serverFiles) server += readFileSync(f, 'utf8') + '\n';

const routes = new Set();
for (const m of server.matchAll(/\.(?:get|post|put|delete|use)\(\s*['"`](\/api\/[^'"`]+)['"`]/g)) routes.add(m[1]);

/** 归一化：`:id` → `:p`，便于模板比较 */
const norm = (p) => p.replace(/:[A-Za-z0-9_]+/g, ':p').replace(/\/+$/, '');
const normRoutes = new Set([...routes].map(norm));
/** 挂载前缀（`/api/admin`、`/api/dem` 这种 ≤2 段的 use 挂载） */
const mountPrefixes = [...routes].filter((r) => r.count === undefined && (r.match(/\//g) ?? []).length <= 2).map(norm);

function covered(path) {
  const n = norm(path);
  if (normRoutes.has(n)) return true;
  // 参数路由：/api/content/announcement 命中 /api/content/:p
  const segs = n.split('/');
  for (const r of normRoutes) {
    const rs = r.split('/');
    if (rs.length !== segs.length) continue;
    if (rs.every((s, i) => s === segs[i] || s === ':p')) return true;
  }
  return mountPrefixes.some((m) => n === m || n.startsWith(m + '/'));
}

const unmatched = [...clientPaths.entries()]
  .filter(([p]) => !covered(p))
  .map(([path, file]) => ({ path, file }));

const out = {
  clientPaths: clientPaths.size,
  serverRoutes: routes.size,
  unmatched,
  ok: unmatched.length === 0,
};
// B5576：测试执行本脚本时证据进临时目录（否则每跑一次就改写仓库内跟踪文件）
writeFileSync(evidencePath('_tmp_b3521_api_route_audit.json', 'B3521_EVIDENCE_DIR'), JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : 1);
