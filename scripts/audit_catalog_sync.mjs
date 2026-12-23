#!/usr/bin/env node
/**
 * B5121 —— **「手工维护的清单 ↔ 代码真源」逐键对拍**（一个闸门管一类）
 *
 * 由来（同一天连撞两次）：
 * - B5119：后台 `API_CATALOG` 把 `/api/customer-profile` 标成 `guard: '-'`，实际有 router 级 `profileGuard`；
 * - B5120：`RATE_LIMIT_DESC` 注释写「与 RATE_LIMITS 同步维护」，实际少了 `roundtable` 桶（11 vs 10）。
 *
 * 两次都是「清单靠人手同步、错了不会报错」⇒ 分别补了单点锁。但**这类清单还有别的**，
 * 所以做成一个可复用闸门：每个 check 从源码**静态解析**两边真源，逐键（必要时逐值）对拍。
 * 判据在 `scripts/lib/catalog_sync.mjs`（纯函数，锁可喂“故意改坏的文本”做反证）。
 *
 * 现有 checks：
 *   1. `api_catalog_guard`：凡被 router 级 `.use(prefix, guard)` 覆盖的路径，清单不许写 `guard: '-'`；
 *   2. `rate_limit_desc`：`RATE_LIMIT_DESC` 与 `RATE_LIMITS` 键集相同，且 `N 次/分钟 = max×60000/windowMs`；
 *   3. `license_modules`：`MODULE_FAMILY` 服务端/前端两份完全相同、`MODULE_LABELS` 键集 = `LICENSE_MODULES`、
 *      所有 `<ModuleGate module="X">` 的 X ∈ `LICENSE_MODULES`（写错一个字母 = 该面板永远解不开）。
 *
 * 用法：
 *   node scripts/audit_catalog_sync.mjs           # 表格输出
 *   node scripts/audit_catalog_sync.mjs --json
 *   node scripts/audit_catalog_sync.mjs --gate    # 不一致 ⇒ exit 1
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { checkApiCatalogGuard, checkRateLimitDesc, checkLicenseModules } from './lib/catalog_sync.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--gate'], 'node scripts/audit_catalog_sync.mjs [--json] [--gate]');
const AS_JSON = argv.includes('--json');
const GATE = argv.includes('--gate');

/**
 * B5121b —— **演练根可覆盖**（`CATALOG_SYNC_ROOT`）。
 *
 * 判据要求“真反证”：注入坏样例 ⇒ 期望 exit 1。而本脚本读的是仓库真源，
 * 不能为了反证去改真实文件（`b5121` 锁已先用纯函数做过一轮，但闸门要求的是**脚本级** exit 1）。
 * 所以和其它演练一致：给一个 root 覆盖，测试往临时目录拷一份真源、改坏一处、再跑脚本。
 */
const ROOT = process.env.CATALOG_SYNC_ROOT || process.cwd();
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const walk = (dir, out = []) => {
  const abs = join(ROOT, dir);
  let names = [];
  try { names = readdirSync(abs); } catch { return out; }
  for (const n of names) {
    const p = join(abs, n);
    if (statSync(p).isDirectory()) walk(join(dir, n), out);
    else if (/\.tsx$/.test(n)) out.push(join(dir, n)); // 返回**相对 ROOT** 的路径，交给 read() 拼
  }
  return out;
};

const sources = {
  admin: read('server/routes/admin.ts'),
  routers: {
    'server/routes/customer_profile.ts': read('server/routes/customer_profile.ts'),
    'server/routes/knowledge_base.ts': read('server/routes/knowledge_base.ts'),
    'server/routes/admin.ts': read('server/routes/admin.ts'),
  },
  rateLimit: read('server/middleware/rateLimit.ts'),
  licenseCore: read('server/license_core.ts'),
  licenseStore: read('src/stores/licenseStore.ts'),
  gateFiles: walk('src').map((f) => read(f)),
};

const checks = [
  checkApiCatalogGuard(sources),
  checkRateLimitDesc(sources),
  checkLicenseModules(sources),
];
const out = {
  at: new Date().toISOString(),
  checks: checks.map((c) => ({ name: c.name, rows: c.rows, problems: c.problems, ...(c.detail ? { detail: c.detail } : {}) })),
  ok: checks.every((c) => c.problems.length === 0),
};

if (AS_JSON) {
  process.stdout.write(JSON.stringify(out, null, 1) + String.fromCharCode(10));
} else {
  console.log('手工清单 ↔ 代码真源（逐键对拍）');
  for (const c of checks) {
    const flag = c.problems.length === 0 ? '✓' : '✗';
    console.log(`  ${flag} ${c.name}（${c.rows} 行）${c.problems.length ? `：${c.problems.length} 处不一致` : ''}`);
    for (const p of c.problems) console.log(`      · ${p}`);
  }
}

if (GATE && !out.ok) {
  console.error('❌ 清单与代码真源不一致 —— 清单是给人看的，标错就是误导（见上文逐条）');
  process.exit(1);
}
