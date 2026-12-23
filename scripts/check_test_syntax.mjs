/**
 * B3786 — **测试文件语法闸门**（几秒钟，防"整文件加载失败被 'Tests passed' 掩盖"）
 *
 * 由来：B3785 迁移断言时把 `emissiveIntensity: key === 'inferred'` 塞进单引号字符串里，
 * 两个测试文件直接**语法错误**。跑 `npx vitest run` 显示 `Tests 4 passed` 一片绿，
 * 只有 `Test Files 2 failed` 那一行在说实话 —— 而这两行很容易被后面的输出刷走。
 * `tsc --noEmit` 也不管：tsconfig 排除 tests 目录（tests 有自己的 tsconfig）。
 *
 * 做法：用 esbuild（构建链已有依赖）逐个 transform 所有 `tests/**\/*.test.ts(x)`，
 * 只做**语法**检查（不做类型/模块解析，那要跑 vitest 本体）。
 *
 *   node scripts/check_test_syntax.mjs            # 全量
 *   node scripts/check_test_syntax.mjs --quiet    # 只打结论
 *
 * 退出码：0 = 全部可解析；1 = 有语法错误（列出文件:行:列 + 原因）。
 */
import { transformSync } from 'esbuild';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const quiet = process.argv.includes('--quiet');
/**
 * B5135 —— 根目录可覆盖（`TEST_SYNTAX_ROOT`），默认仍是 `process.cwd()`。
 *
 * 由来：反证（故意写坏一个文件）原来把 `tests/_tmp_b3786_probe_broken.test.ts`
 * **写进仓库树里**再删。并行跑整片时，别的扫描器（`audit_json_outlet_coverage.mjs` /
 * `audit_test_dir_coverage` / 本闸门自己的"全仓可解析"那条）会**撞上它**：
 * 实测 `b4923` 直接 ENOENT（枚举到、打开前被删），或被计进文件数。
 * 现：反证改在系统临时目录里搭一个 `<tmp>/tests/`，用本开关指过去 —— 与本闸门判据等价
 * （同样是"扫 tests/**，坏文件必被抓"），但**不再污染仓库**。同 `CATALOG_SYNC_ROOT`（B5121）的写法。
 */
const ROOT = process.env.TEST_SYNTAX_ROOT || process.cwd();
const TEST_ROOT = join(ROOT, 'tests');

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    const p = join(dir, name);
    let st;
    try {
      st = statSync(p);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(p, out);
    else if (/\.test\.tsx?$/.test(name)) out.push(p);
  }
  return out;
}

const files = walk(TEST_ROOT);
if (files.length === 0) {
  console.error(`✗ 未找到任何 tests/**/*.test.ts(x) —— 路径或配置异常（root=${ROOT}）`);
  process.exit(1);
}

const failures = [];
const t0 = Date.now();
for (const f of files) {
  const src = readFileSync(f, 'utf8');
  const loader = f.endsWith('.tsx') ? 'tsx' : 'ts';
  try {
    transformSync(src, { loader, format: 'esm', target: 'node20', logLevel: 'silent' });
  } catch (e) {
    // esbuild 的 errors[0] 带 text/location；没有就退回 message
    const err = e?.errors?.[0];
    const loc = err?.location;
    const where = loc ? `${relative(ROOT, f)}:${loc.line}:${loc.column}` : relative(ROOT, f);
    failures.push(`${where}  ${err?.text ?? e?.message ?? String(e)}`);
  }
}
const ms = Date.now() - t0;

if (failures.length > 0) {
  console.error(`✗ 测试文件语法检查失败：${failures.length}/${files.length} 个文件无法解析（${ms}ms）`);
  for (const line of failures.slice(0, 40)) console.error(`  - ${line}`);
  if (failures.length > 40) console.error(`  … 还有 ${failures.length - 40} 个`);
  console.error('  这类错误在 vitest 里只表现为 "Test Files N failed"，而 "Tests X passed" 仍是一片绿。');
  process.exit(1);
}

if (!quiet) console.log(`✓ 测试文件语法检查：${files.length} 个文件全部可解析（${ms}ms）`);
else console.log(`✓ test-syntax ${files.length} files ${ms}ms`);
