#!/usr/bin/env node
/**
 * B4174 — **模块级 env 常量**普查（"改 env 测不到"的坑已经踩了两次）
 *
 * 由来：
 * - B4171 `const TTL = Number(process.env.TERRARIUM_ELEV_TILE_NEG_TTL_MS ?? 60000)`
 *   ⇒ 测试 `process.env.X = '1'` **不生效**，锁3 假红 `expected 3 to be greater than 3`；
 * - B4173 `const OVERPASS_MAX_RPS = Number(process.env.OVERPASS_MAX_RPS ?? 2)`
 *   ⇒ `resetOverpassTokensForTest(0)` 改不动它，锁3 实测仍等 506ms。
 *
 * 同一个坑一个月踩两次 ⇒ 把它变成"看得见的清单"：
 * 下面每一处都**在模块加载那一刻**把 env 冻成常量。它们在生产里没问题（进程 env 固定），
 * 但**任何想靠改 env 来测它的测试都会静默失效**——这正是两次假红的形态。
 *
 * 判据：
 * - `frozen`   = 模块级 `const X = ... process.env ...`
 * - `hasHook`  = 同文件里有 `*ForTest(` 或 `set*ForTest(` 注入点（可测）
 * - `needsFix` = frozen 且**没有**任何 hook ⇒ 这里的值无法被测试改动
 *
 * 用法：`node scripts/audit_module_env_consts.mjs [--json] [--gate]`
 *   `--gate`：`needsFix > BASELINE` 才 exit 1（棘轮，只许降）
 */
import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';
import process from 'node:process';

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const GATE = args.includes('--gate');
/** 棘轮基线（B4174 实测；只许降不许升） */
const BASELINE = Number(process.env.MODULE_ENV_CONST_BASELINE ?? 0);

const RE = /^(export )?const ([A-Z_][A-Z_0-9]*) *= *[^;\n]*process\.env/m;
const files = [...globSync('server/**/*.ts'), ...globSync('src/**/*.ts')].filter(
  (f) => !f.includes('.test.') && !f.includes('node_modules'),
);

const rows = [];
for (const f of files) {
  let src;
  try { src = readFileSync(f, 'utf8'); } catch { continue; }
  const lines = src.split(/\r?\n/);
  let hasHook = /ForTest(\(|=)/.test(src) || /set[A-Z][A-Za-z]*ForTest\(/.test(src);
  for (let i = 0; i < lines.length; i += 1) {
    const m = RE.exec(lines[i]);
    if (!m) continue;
    // 排除函数体内的（缩进过的行不是模块级）
    if (/^\s+/.test(lines[i])) continue;
    rows.push({ file: f, line: i + 1, name: m[2], hasHook, needsFix: !hasHook });
  }
}

const needsFix = rows.filter((r) => r.needsFix);
const out = { at: new Date().toISOString(), total: rows.length, needsFix: needsFix.length, baseline: BASELINE, rows };
if (JSON_OUT) {
  console.log(JSON.stringify(out, null, 1));
} else {
  console.log(`模块级 env 常量 ${rows.length} 处；**无测试钩子** ${needsFix.length} 处（基线 ${BASELINE}）`);
  for (const r of needsFix) console.log(`  · ${r.file}:${r.line}  ${r.name}`);
  console.log('\n说明：这些值在模块加载时冻结。想靠改 env 测它们会静默失效（B4171/B4173 两次假红）。');
  console.log('处置：①加 `*ForTest` 注入点；或②改成函数读取（`const x = () => Number(process.env.X ?? d)`）。');
}
if (GATE && needsFix.length > BASELINE) {
  console.error(`\n❌ 无钩子的模块级 env 常量 ${needsFix.length} > 基线 ${BASELINE}（不许新增）`);
  process.exit(1);
}
