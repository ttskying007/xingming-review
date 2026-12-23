#!/usr/bin/env node
/**
 * B4025 — **`require()` 使用普查**（ESM/打包环境下「测试永远测不到、线上却跑得一节」
 *
 * 背景（B4024e/B4025 实证）：
 *   - `health_extra.ts` 曾用 `require('./routes/tile_proxy.ts')` 拿 4 个 health 字段，
 *     而 **ESM/vitest 下 `require` 不可用** ⇒ 异常被 `catch {}` 吞掉 ⇒ 那 4 个字段在测试里**从来没被验证**；
 *     但 dist 是 esbuild 打的 **CJS** bundle ⇒ `require` 能跑 ⇒ 「测试绿 + 线上行为不同」同时成立。
 *   - 同一文件里还有 `require('node:os')` / `require('node:v8')`（内置模块，静态 import 零成本）。
 *   - `server.ts` 的请求归因（B3694）曾用 `require` 拿 `license_core` / `authGuard` —— 影响的是
 *     **安全相关归因能力**，测试里同样测不到。
 *
 * 判据：
 *   1. 扫 `src/`、`server/`、`server.ts` 里的 `require(` 调用（剥注释 / 剥字符串中的说明文字）；
 *   2. **豁免**：`createRequire`、`require.resolve`、`.cjs` 文件、测试文件；
 *   3. **正当保留**：紧邻上方出现 `@lazy-require` 注释的（用于“静态 import 会把大模块拉进启动路径”这一族），
 *      每条必须写出**为什么**；
 *   4. 其余一律视为缺陷（`--gate` 时 exit 1）。
 *
 * 用法：node scripts/audit_require_usage.mjs [--json] [--gate]
 */
import fs from 'node:fs';
import path from 'node:path';
import { resolveOutPath } from './lib/out_path.mjs';   // B4877b：绝对路径落点

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const gate = args.includes('--gate');
const ROOT = process.cwd();

const DIRS = ['src', 'server'];
const EXTRA_FILES = ['server.ts'];
const SKIP_DIR = new Set(['node_modules', 'dist', 'dist_next', '.git', 'coverage', '_test_logs']);

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIR.has(e.name)) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|mts|cts)$/.test(e.name) && !/\.(test|spec)\./.test(e.name)) out.push(full);
  }
}

const files = [];
for (const d of DIRS) {
  const abs = path.join(ROOT, d);
  if (fs.existsSync(abs)) walk(abs, files);
}
for (const f of EXTRA_FILES) if (fs.existsSync(path.join(ROOT, f))) files.push(path.join(ROOT, f));

const RE = /\brequire\s*\(/g;
const hits = [];
for (const abs of files) {
  const rel = path.relative(ROOT, abs).split(path.sep).join('/');
  const lines = fs.readFileSync(abs, 'utf8').split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const code = raw.split('//')[0];
    if (!code.trim()) continue;
    if (code.includes('createRequire') || code.includes('require.resolve')) continue;
    RE.lastIndex = 0;
    const m = RE.exec(code);
    if (!m) continue;
    // 正当保留：上方 3 行内出现 @lazy-require
    const ctx = lines.slice(Math.max(0, i - 3), i).join('\n');
    const lazy = ctx.includes('@lazy-require');
    const reasonLine = lines.slice(Math.max(0, i - 3), i).find((l) => l.includes('@lazy-require')) ?? '';
    hits.push({
      file: rel,
      line: i + 1,
      snippet: raw.trim().slice(0, 120),
      verdict: lazy ? 'lazy-allowed' : 'violation',
      reason: lazy ? reasonLine.replace(/^[\s/*]+/, '').trim() : '',
    });
  }
}

const violations = hits.filter((h) => h.verdict === 'violation');
const lazyAllowed = hits.filter((h) => h.verdict === 'lazy-allowed');

const out = {
  at: new Date().toISOString(),
  filesScanned: files.length,
  total: hits.length,
  violationCount: violations.length,
  lazyAllowedCount: lazyAllowed.length,
  violations,
  lazyAllowed,
};

if (asJson) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`扫描 ${out.filesScanned} 个源文件，\`require(\` 共 ${out.total} 处`);
  if (lazyAllowed.length > 0) {
    console.log(`ℹ 正当保留（@lazy-require）${lazyAllowed.length} 处：`);
    for (const h of lazyAllowed) console.log(`  · ${h.file}:${h.line} —— ${h.reason.slice(0, 90)}`);
  }
  if (violations.length === 0) {
    console.log('✅ 未发现「无理由的 require()」（ESM/vitest 下会静默失效）');
  } else {
    console.log(`❌ ${violations.length} 处 require() 没有正当理由（ESM/vitest 下测试永远测不到）：`);
    for (const h of violations) console.log(`  · ${h.file}:${h.line}  ${h.snippet}`);
    console.log('  处置：改静态 import；确需延迟加载的，用 `@lazy-require <理由>` 标注并接受"该字段测试覆盖不到"。');
  }
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
const outFile = process.env.REQUIRE_AUDIT_OUT || 'docs/evidence/_tmp_b4025_require_usage.json';
fs.writeFileSync(resolveOutPath(outFile, ROOT), JSON.stringify(out, null, 2), 'utf8');

if (gate && violations.length > 0) process.exit(1);
process.exit(0);
