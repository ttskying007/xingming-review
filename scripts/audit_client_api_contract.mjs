/**
 * B4353 —— **前端调用 × 服务端路由** 契约闸门（防"客户端调一个不存在的端点"）。
 *
 * 由来：B3749 记录过两个端点（`/api/geo/reverse`、`/api/geo/geocode`）**客户端一直在调、服务端却没有**
 * —— 结果地名永远为空、地址永远解析失败，而且**不报错**（405/404 被 catch 吃掉）。
 * 这类问题靠肉眼看不出来：面板照常渲染，只是数据是兜底文案。
 *
 * 判据：
 *  - 客户端侧：扫 `src/**` 里 `'/api/...'` 字面量（模板串里的 `${…}` 与 `{z}/{x}/{y}` 统一折成 `*`）；
 *  - 服务端侧：扫 `server.ts` + `server/routes/*.ts` 的 `xxxRouter.<method>('/api/…')`（含 `app`）；
 *  - 逐个匹配（段数相同、`*` 可通配），缺一个就 exit 1 并打印"谁在调"。
 *
 * 用法：
 *   node scripts/audit_client_api_contract.mjs            # 报告
 *   node scripts/audit_client_api_contract.mjs --gate     # 缺口 > 0 ⇒ exit 1
 *   AUDIT_CLIENT_EXTRA_DIR=<dir> 可额外扫一个目录（反证演练用，B3862/B3869 同一手法）
 */
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const argv = process.argv.slice(2);
const known = new Set(['--gate', '--json', '--help']);
const unknown = argv.filter((a) => !known.has(a));
if (unknown.length) {
  console.error(`✗ 未知参数：${unknown.join(' ')}`);
  console.error('用法：node scripts/audit_client_api_contract.mjs [--gate] [--json]');
  process.exit(2);
}
const GATE = argv.includes('--gate');
const AS_JSON = argv.includes('--json');

const walk = (dir, out = []) => {
  let names = [];
  try { names = readdirSync(dir); } catch { return out; }
  for (const n of names) {
    const p = path.join(dir, n);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) {
      if (n === 'node_modules' || n.startsWith('.')) continue;
      walk(p, out);
    } else if (/\.(ts|tsx)$/.test(n)) out.push(p);
  }
  return out;
};

/** 归一化客户端路径：去掉 query，`${…}` 与 `{z}` 折成 `*`，去尾部斜杠 */
export function normalizeClientPath(lit) {
  let p = String(lit).split('?')[0];
  p = p.replace(/\$\{[^}]*\}/g, '*').replace(/\{[A-Za-z0-9_]+\}/g, '*');
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p;
}

const CLIENT_RE = /['"`](\/api\/[A-Za-z0-9_\-./:${}?=&%]*)['"`]/g;
const SERVER_RE = /(?:app|[A-Za-z_$][\w$]*[Rr]outer)\.(get|post|put|patch|delete|all)\(\s*['"`](\/api\/[^'"`]*)['"`]/g;

/**
 * **剥注释再扫**（B3905/B3898 的坑：注释里引用的路径会被当成真调用）。
 *
 * B4880 —— 实现已收敛到 `scripts/lib/comment_strip.mjs`（状态机版，**不碰字符串内**）；
 * 这里 re-export 保持既有 API（测试与其它脚本 import 的路径不变）。
 */
import { stripComments } from './lib/comment_strip.mjs';
export { stripComments };   // 转发 + 本地绑定（`export { x } from ...` 不产生本地绑定）

export function collectClientPaths(root = ROOT, extraDirs = []) {
  const out = new Map();
  const dirs = [path.join(root, 'src'), ...extraDirs].filter(Boolean);
  for (const d of dirs) {
    for (const f of walk(d)) {
      const src = stripComments(readFileSync(f, 'utf8'));
      CLIENT_RE.lastIndex = 0;
      let m;
      while ((m = CLIENT_RE.exec(src))) {
        const norm = normalizeClientPath(m[1]);
        if (!out.has(norm)) out.set(norm, new Set());
        out.get(norm).add(path.relative(root, f).split(path.sep).join('/'));
      }
    }
  }
  return out;
}

export function collectServerRoutes(root = ROOT) {
  const files = [path.join(root, 'server.ts')];
  const dir = path.join(root, 'server', 'routes');
  try { for (const f of readdirSync(dir)) if (f.endsWith('.ts')) files.push(path.join(dir, f)); } catch { /* ignore */ }
  const out = new Map();      // normalized path -> Set(method)
  for (const f of files) {
    let src = '';
    try { src = readFileSync(f, 'utf8'); } catch { continue; }
    SERVER_RE.lastIndex = 0;
    let m;
    while ((m = SERVER_RE.exec(src))) {
      const norm = m[2].replace(/\/:[A-Za-z0-9_]+/g, '/*');
      if (!out.has(norm)) out.set(norm, new Set());
      out.get(norm).add(m[1].toUpperCase());
    }
  }
  return out;
}

/**
 * 段逐位匹配，`*` 通配。
 * **允许客户端路径是服务端路由的"前缀"**：现场 `TERRARIUM_TILE_PREFIX_PROXY = '/api/tiles/terrarium'`
 * 是拿来拼 `${prefix}/${z}/${x}/${y}.png` 的，本身不是端点（首版把它判成"服务端没注册"）。
 */
export function routeMatches(clientPath, serverPath) {
  const a = serverPath.split('/');
  const b = clientPath.split('/');
  if (b.length > a.length) return false;
  return b.every((seg, i) => seg === '*' || a[i] === '*' || seg === a[i]);
}

const client = collectClientPaths(ROOT, (process.env.AUDIT_CLIENT_EXTRA_DIR || '').split(path.delimiter).filter(Boolean));
const serverRoutes = collectServerRoutes(ROOT);
const serverList = [...serverRoutes.keys()];
const missing = [];
for (const [p, files] of [...client].sort()) {
  if (!serverList.some((r) => routeMatches(p, r))) missing.push({ path: p, files: [...files].slice(0, 3) });
}

const evidence = {
  at: new Date().toISOString(),
  clientPaths: client.size,
  serverRoutes: serverRoutes.size,
  missing,
};
const outFile = process.env.API_CONTRACT_EVIDENCE;
if (outFile) {
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, JSON.stringify(evidence, null, 1), 'utf8');
}

if (AS_JSON) console.log(JSON.stringify(evidence, null, 1));
else {
  console.log(`前端调用 ${client.size} 条路径 ｜ 服务端 ${serverRoutes.size} 条路由 ｜ **缺口 ${missing.length}**`);
  for (const m of missing) console.log(`  ✗ ${m.path}  ← ${m.files.join(', ')}`);
}

if (GATE && missing.length > 0) {
  console.error(`\n✗ 有 ${missing.length} 条前端调用的端点**服务端没有注册**（这类问题通常静默失败，B3749/B4353）`);
  process.exit(1);
}
