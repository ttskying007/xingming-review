/**
 * B3924 — **引擎层重复函数普查**（同名**导出**函数出现在多份文件里）
 *
 * 由来：皇极曾有两份 `calcSeasonalModifier`，B3865 只修了一份、另一份带旧 bug 活了三批（B3922 才发现）。
 * 重复实现的代价不是"多写几行"，而是**下次改动的命中率** —— 改算法的人必须记得"有几份、分别在哪"。
 *
 * 判据说明（B3924b）：只统计 **export** 的函数。首版把模块内局部助手也算进来，
 * 得到 413 个"重复名"，绝大多数是 `src`/`push`/`has`/`idx`/`dx` 这类局部变量名 —— 那不算"两份实现"。
 *
 * 用法：
 *   node scripts/audit_duplicate_engine_functions.mjs        # 摘要 + json 证据
 *   node scripts/audit_duplicate_engine_functions.mjs --md   # 另写 docs/引擎重复函数名录_20261029.md
 */
import fs from 'node:fs';
import { resolveOutPath, evidencePath } from './lib/out_path.mjs';   // B5576：绝对路径不被 path.join 拼坏 + XMSY 可改道
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const ROOT = process.cwd();
// B3948：未知参数直接失败（否则打错开关会静默退化成"只报告不判定"）
assertKnownFlags(process.argv, ['--md', '--gate-dup'], 'node scripts/audit_duplicate_engine_functions.mjs [--md] [--gate-dup]');
const SCAN_ROOT = process.env.DUP_SCAN_DIR || path.join(ROOT, 'src/engine');
const OUT_JSON = process.env.DUP_OUT || evidencePath('_tmp_b3924_duplicate_functions.json');   // B5576：XMSY 可改道
const WRITE_MD = process.argv.includes('--md');
const MD_OUT = 'docs/引擎重复函数名录_20261029.md';

function walk(dir, out = []) {
  let names = [];
  try {
    names = fs.readdirSync(dir);
  } catch {
    return out;
  }
  for (const n of names) {
    const p = path.join(dir, n);
    let st;
    try {
      st = fs.statSync(p);
    } catch {
      continue;
    }
    if (st.isDirectory()) walk(p, out);
    else if (n.endsWith('.ts') && !n.includes('.test.') && !n.startsWith('_tmp_')) out.push(p);
  }
  return out;
}

/** 导出函数声明：`export function name(` / `export async function name(` */
const EXPORT_DECL = /export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]{2,})\s*\(/g;
/** 导出箭头/函数表达式：`export const name = (` / `export const name = function` / `export const name = async (` */
const EXPORT_CONST = /export\s+const\s+([A-Za-z_$][\w$]{2,})\s*=\s*(?:async\s*)?(?:\(|function\b)/g;

const files = walk(SCAN_ROOT);
/** @type {Map<string, string[]>} */
const byName = new Map();
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const seen = new Set();
  for (const re of [EXPORT_DECL, EXPORT_CONST]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(src)) !== null) seen.add(m[1]);
  }
  for (const name of seen) {
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(rel);
  }
}

const dups = [...byName.entries()]
  .filter(([, fs_]) => fs_.length >= 2)
  .map(([name, fs_]) => ({ name, files: fs_.sort(), count: fs_.length }))
  .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

const summary = {
  at: new Date().toISOString(),
  scanRoot: path.relative(ROOT, SCAN_ROOT).split(path.sep).join('/'),
  filesScanned: files.length,
  exportedNames: byName.size,
  duplicated: dups.length,
  top: dups.slice(0, 60),
};

// B5576/B4877b：绝对落点不能被 `path.join(ROOT, …)` 拼坏
const OUT_ABS = resolveOutPath(OUT_JSON, ROOT);
fs.mkdirSync(path.dirname(OUT_ABS), { recursive: true });
fs.writeFileSync(OUT_ABS, JSON.stringify(summary, null, 1));

console.log(
  `引擎重复（导出）函数：扫描 ${summary.filesScanned} 文件 / ${summary.exportedNames} 个导出名，` +
    `**${summary.duplicated} 个名字出现在 ≥2 个文件**`,
);
for (const d of dups.slice(0, 12)) {
  console.log(`  · ${d.name} ×${d.count}：${d.files.slice(0, 3).join('、')}${d.count > 3 ? ' …' : ''}`);
}

/**
 * B3942：**棘轮闸门** —— 重复导出名超过基线即失败。
 * 基线取当日实测（当前 8），每完成一次收敛就同步下调（B3931 口径：棘轮要跟着收紧）。
 * 用 `DUP_BASELINE` 可覆盖（演练用）。
 */
const GATE = process.argv.includes('--gate-dup');
const BASELINE = Number(process.env.DUP_BASELINE || 8);
if (GATE && summary.duplicated > BASELINE) {
  console.error(`✗ 重复导出函数 ${summary.duplicated} 个 > 基线 ${BASELINE}：`);
  for (const d of dups.slice(0, 12)) console.error(`  · ${d.name} ×${d.count}：${d.files.slice(0, 2).join('、')}`);
  process.exit(1);
}

if (WRITE_MD) {
  const lines = [
    '# 引擎重复（导出）函数名录（2026-10-29，B3924）',
    '',
    `> 扫描 \`${summary.scanRoot}\` 共 ${summary.filesScanned} 个文件；` +
      `**${summary.duplicated} 个导出函数名**出现在 ≥2 个文件。`,
    '> 本名录**只报告不判定**：同名不同义（各域自有实现）可保留；同名同义（如已收敛的 `calcSeasonalModifier`）应收敛。',
    '',
    '| 函数名 | 份数 | 文件 |',
    '|---|---|---|',
  ];
  for (const d of dups) lines.push(`| \`${d.name}\` | ${d.count} | ${d.files.join('<br>')} |`);
  fs.writeFileSync(path.join(ROOT, MD_OUT), lines.join('\n') + '\n');
  console.log(`✓ 已写出 ${MD_OUT}`);
}
