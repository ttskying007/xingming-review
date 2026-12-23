/**
 * B4355 —— **本应用路由表**（无副作用模块，可被工具/测试直接 import）
 *
 * 为什么单独抽出来：`scripts/log_window_summary.mjs` 是**顶层执行**脚本（import 就会跑一遍全量统计并打印），
 * 于是任何想复用"路由表"的工具只能**复制一份正则**——而这正是 B4348/B4354 两次 bug 的来源
 * （复制的那份没有 `xxxRouter` 支持、没有 catch-all 排除）。现在只有这一份实现。
 *
 * 判据：
 *  - 只读 `server.ts` 与 `server/routes/*.ts`（路由的唯二装配点）；
 *  - 匹配 `app|xxxRouter.<method>('/api/...')`（**变量名不只叫 `router`**，B4348）；
 *  - **literal 含 `*` 的一律跳过**（`app.all('/api/*')` 是 404 处理器，不是路由证据，B4354）；
 *  - 参数段 `/:id` → `[^/]+`；读不到就返回空数组（调用方自行降级并留痕）。
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export const ROUTE_RE = /(?:app|[A-Za-z_$][\w$]*[Rr]outer)\.(get|post|put|patch|delete|all)\(\s*['"`](\/api\/[^'"`]*)['"`]/g;

const SPECIAL = '\\^$.|?+()[]{}';

/** 把字面量路由编译成正则（参数段通配、特殊字符转义） */
export function compileRouteLiteral(lit) {
  let body = '';
  for (const ch of lit) {
    if (SPECIAL.includes(ch)) body += '\\' + ch;
    else if (ch === '*') body += '[^/]*';
    else body += ch;
  }
  // B4355：**必须把参数名一起换掉**。旧写法 `split('/:').join('/[^/]+')` 只换掉前缀，
  // 残留参数名 ⇒ `/api/history/:id` 编译成 `[^/]+id`（只能匹配 "…abcid"）⇒
  // **所有参数路由从未命中过真实路径**（这类 4xx 会被误报成"未登记路径"）。
  body = body.replace(new RegExp('/:[A-Za-z0-9_]+', 'g'), '/[^/]+');
  return new RegExp('^' + body + '$');
}

/**
 * @returns {Array<{method: string, re: RegExp, lit: string}>}
 *   另带 `skipped`（被跳过的通配 literal 数）挂在数组属性上，便于自证"不是因为没扫到才没有"。
 */
export function buildAppRouteMatchers(constants = {}) {
  const {
    root = process.env.LWS_ROOT || process.cwd(),
    readFile = readFileSync,
    readDir = readdirSync,
    exists = existsSync,
  } = constants;
  const out = [];
  let skipped = 0;
  try {
    const files = [join(root, 'server.ts')];
    const dir = join(root, 'server', 'routes');
    if (exists(dir)) for (const f of readDir(dir)) if (f.endsWith('.ts')) files.push(join(dir, f));
    for (const f of files) {
      if (!exists(f)) continue;
      const src = readFile(f, 'utf8');
      for (const m of src.matchAll(ROUTE_RE)) {
        const method = String(m[1]).toUpperCase();
        const lit = m[2];
        if (lit.includes('*')) { skipped += 1; continue; }
        out.push({ method, re: compileRouteLiteral(lit), lit });
      }
    }
  } catch { /* 读不到 ⇒ 空表，调用方降级 */ }
  out.skipped = skipped;
  return out;
}

/** 段逐位匹配（`*` 通配；客户端路径可以是路由前缀，B4353/B4354） */
export function routeMatches(clientPath, serverPath) {
  const a = serverPath.split('/');
  const b = clientPath.split('/');
  if (b.length > a.length) return false;
  return b.every((seg, i) => seg === '*' || a[i] === '*' || seg === a[i]);
}

/** 某路径命中的路由（含方法）；用于"这条 4xx 是不是我们自己的路由" */
export function routesFor(matchers, path) {
  return matchers.filter((m) => m.re.test(path));
}
