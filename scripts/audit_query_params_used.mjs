#!/usr/bin/env node
/**
 * **B5235 —— 查询参数"读了却没用"的静态闸门。**
 *
 * 族谱：B5004「`radiusKm` 无 bbox 时无效」、B5234「未知 `omit` 键静默忽略」——
 * 共同点是**参数被接受但没被满足**。这里锁最机械的一种：
 * `const x = …req.query.y…` 之后，**x 在同一文件后续 600 行里再没出现过**。
 *
 * 口径（避免误报）：
 *  - 只看 `const|let NAME = …req.query.PARAM…` 这一行赋值；
 *  - 只在同一文件后续 600 行里按**完整标识符边界**找 NAME；
 *  - `_` 前缀显式豁免。
 *
 * **零文件扫描的绿等于没扫**（B5137/B5233 同族，本脚本第一版就踩了）：
 * 扫到的文件数低于 `QUERY_PARAMS_MIN_FILES`（默认 10）⇒ exit 1。
 *
 * 用法：`node scripts/audit_query_params_used.mjs [--gate]`
 * 环境：`QUERY_PARAMS_ROOT`（测试指到 fixtures）、`QUERY_PARAMS_MIN_FILES`
 * 退出码：0 通过；1 有死参数或扫描面过小（`--gate` 时死参数才 exit 1）
 */
import fs from 'node:fs';
import path from 'node:path';

const GATE = process.argv.includes('--gate');
const ROOT = process.env.QUERY_PARAMS_ROOT || '.';
const MIN_FILES = Number(process.env.QUERY_PARAMS_MIN_FILES ?? 10);
const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist_next', 'tests', '批命', 'src']);

/** 递归收集 `.ts`（默认只扫 server 侧；给了 ROOT 覆盖则递归该目录全部 .ts） */
function collectFiles() {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.name.startsWith('.') || SKIP_DIRS.has(e.name)) continue;
      const abs = path.join(dir, e.name);
      if (e.isDirectory()) walk(abs);
      else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) out.push(abs);
    }
  };
  /**
   * 默认根只扫 server 侧：npm 运行时 ROOT='.'，直接 walk 会把 src/、批命/ 一起扫进来（实测 1426 文件）。
   * 测试用 `QUERY_PARAMS_ROOT` 指临时目录时，才递归它自己的全部 .ts。
   */
  const targets = process.env.QUERY_PARAMS_ROOT
    ? [ROOT]
    : ['server.ts', 'server'].map((p) => path.join(ROOT, p)).filter((p) => fs.existsSync(p));
  for (const t of targets) {
    if (fs.statSync(t).isDirectory()) walk(t);
    else out.push(t);
  }
  return out;
}

const FILES = collectFiles();
if (FILES.length < MIN_FILES) {
  console.error(`✗ 只扫到 ${FILES.length} 个 .ts（下限 ${MIN_FILES}）—— 根路径不对？零文件扫描的绿等于没扫`);
  process.exit(1);
}

const rows = [];
for (const file of FILES) {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    const m = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*[^=]*req\.query\.([A-Za-z_$][\w$]*)/.exec(line);
    if (!m) return;
    const [, name, param] = m;
    if (name.startsWith('_')) return; // 显式豁免
    const rest = lines.slice(i + 1, i + 600).join('\n');
    const re = new RegExp('(?<![A-Za-z0-9_$])' + name + '(?![A-Za-z0-9_$])', 'g');
    if ((rest.match(re) ?? []).length === 0) {
      rows.push({ file: path.relative(ROOT, file), line: i + 1, name, param });
    }
  });
}

if (rows.length === 0) {
  console.log(`✅ 查询参数无"读了不用"（扫描 ${FILES.length} 个文件）`);
  process.exit(0);
}
console.error(`✗ 发现 ${rows.length} 处"读了却没用"的查询参数（参数被接受但没被满足 ⇒ 客户端以为生效）：`);
for (const r of rows) console.error(`  · ${r.file}:${r.line}  query.${r.param} → ${r.name}（后续 600 行零引用）`);
console.error('  修法：要么把它传给下游，要么在响应里回显"未支持"，要么删掉读取（别静默接受）。');
process.exit(GATE ? 1 : 0);
