#!/usr/bin/env node
/**
 * B4024 — **同一 (method, path) 被跨文件注册** 审计
 *
 * 起因（B4023）：`/api/content/:key` 有**两个**处理者 —— `server/routes/content.ts` 的
 * `contentRouter`（`app.use(contentRouter)` 先注册）与 `server.ts` 的一处 `app.get(...)`
 * （**永不命中**）。第一批改的是后者，锁也照着那段源码复刻 ⇒ 全绿，测的是死代码（典型代理信号）。
 *
 * 判据（第一版假阳性 13 组，全是中间件链，已收窄）：
 *   - `app.use(path, …)` **不计** —— 同一前缀挂多个中间件（限流 / 大 body parser / 守卫 / Router）是正常设计；
 *   - `app.<method>(path, <裸标识符>)`（如 `RATE_LIMITS.history`）判定为**中间件**，不计；
 *     handler 一般含 `=>` / `function` / `async` / `(`；
 *   - 只有**跨文件**（≥2 个不同文件）的同 (method, path) 才报 —— 同文件多次几乎都是中间件链。
 * - 白名单（`ALLOW`）必须写**具体理由**并点明“谁是真处理者”（B3860：白名单写错会替错误背书）。
 *
 * 用法：
 *   node scripts/audit_route_duplicates.mjs [--json] [--gate]
 *   --gate  发现违规即 exit 1（供 preflight 使用）
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveOutPath, evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖   // B4877b：绝对路径落点

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const gate = args.includes('--gate');

const ROOT = process.cwd();
const FILES = [
  'server.ts',
  ...fs.readdirSync(path.join(ROOT, 'server/routes'))
    .filter((f) => f.endsWith('.ts'))
    .map((f) => `server/routes/${f}`),
  // 反证演练用（B3869 教训：**不许往被测树里丢文件**去验证闸门，因为并行分片会读到刚被删的文件）
  ...(process.env.ROUTE_DUP_EXTRA ? process.env.ROUTE_DUP_EXTRA.split(',').filter(Boolean) : []),
];

const RE = /\b(?:app|router|[A-Za-z_$][\w$]*Router)\.(get|post|put|delete|patch|all|use)\s*\(\s*(['"`])([^'"`]+)\2\s*(?:,\s*([^)\n]*))?/g;

/** 中间件判定：第二参是裸标识符 / 点号链（handler 一般含 => / function / async / ( ） */
function looksLikeMiddleware(rest) {
  if (!rest) return false;
  const t = rest.trim();
  if (!t) return false;
  if (t.includes('=>') || t.includes('function') || t.includes('async') || t.includes('(')) return false;
  return /^[A-Za-z_$][\w$.]*$/.test(t);
}

/**
 * 白名单：**正当的跨文件同路径**
 * 每条都写清“谁是真处理者、另一个是什么”，禁止“仅用于…”这种含糊理由。
 */
const ALLOW = [
  { key: 'PUT /api/history', reason: 'server.ts 的 `app.put(..., RATE_LIMITS.history)` 是**限流中间件**；真处理者是 server/routes/history.ts' },
  { key: 'GET /api/history', reason: 'server.ts 的 `app.get(..., RATE_LIMITS.historyRead)` 是**限流中间件**；真处理者是 server/routes/history.ts' },
  { key: 'PUT /api/input-draft', reason: 'server.ts 的 `app.put(..., RATE_LIMITS.historyRead)` 是**限流中间件**；真处理者是 server/routes/input_draft.ts' },
];
const ALLOW_KEYS = new Set(ALLOW.map((a) => a.key));

/** 路由参数名归一：`/a/:key` 与 `/a/:id` 视为同一路径形状 */
const normPath = (p) => p.replace(/:[A-Za-z_$][\w$]*/g, ':*').replace(/\/+$/, '') || '/';

const entries = [];
for (const rel of FILES) {
  const abs = path.join(ROOT, rel);
  if (!fs.existsSync(abs)) continue;
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    // 剥行注释（本仓老坑：注释里提到 `app.use(xxx)` 也会被抓）
    const code = lines[i].split('//')[0];
    if (!code.trim()) continue;
    RE.lastIndex = 0;
    let m;
    while ((m = RE.exec(code)) !== null) {
      const [, method, , rawPath, rest] = m;
      if (!rawPath.startsWith('/')) continue;
      if (method.toLowerCase() === 'use') continue;
      if (looksLikeMiddleware(rest)) continue;
      entries.push({ method: method.toUpperCase(), path: normPath(rawPath), raw: rawPath, file: rel, line: i + 1 });
    }
  }
}

const byKey = new Map();
for (const e of entries) {
  const key = `${e.method} ${e.path}`;
  if (!byKey.has(key)) byKey.set(key, []);
  byKey.get(key).push(e);
}

const allDups = [...byKey.entries()]
  .filter(([, list]) => list.length > 1)
  .filter(([, list]) => new Set(list.map((x) => x.file)).size > 1)
  .map(([key, list]) => ({ key, count: list.length, sites: list }));

const duplicates = allDups.filter((d) => !ALLOW_KEYS.has(d.key));
const allowed = allDups
  .filter((d) => ALLOW_KEYS.has(d.key))
  .map((d) => ({ ...d, reason: ALLOW.find((a) => a.key === d.key)?.reason ?? '' }));

const out = {
  at: new Date().toISOString(),
  filesScanned: FILES.length,
  registrations: entries.length,
  duplicateCount: duplicates.length,
  duplicates,
  allowedCount: allowed.length,
  allowed,
};

if (asJson) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`扫描 ${out.filesScanned} 个文件，共 ${out.registrations} 处 handler 注册`);
  if (allowed.length > 0) {
    console.log(`ℹ 白名单（正当重复）${allowed.length} 组：`);
    for (const a of allowed) console.log(`  · ${a.key} —— ${a.reason}`);
  }
  if (duplicates.length === 0) {
    console.log('✅ 未发现跨文件同 (method, path) 重复注册（后者会是死代码）');
  } else {
    console.log(`❌ 发现 ${duplicates.length} 组跨文件重复注册（Express 先到先得 ⇒ 后者是死代码）：`);
    for (const d of duplicates) {
      console.log(`  · ${d.key}  ×${d.count}`);
      for (const s of d.sites) console.log(`      ${s.file}:${s.line}  ${s.raw}`);
    }
  }
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
const outFile = process.env.ROUTE_DUP_OUT || evidencePath('_tmp_b4024_route_duplicates.json');
fs.writeFileSync(resolveOutPath(outFile, ROOT), JSON.stringify(out, null, 2), 'utf8');

if (gate && duplicates.length > 0) process.exit(1);
process.exit(0);
