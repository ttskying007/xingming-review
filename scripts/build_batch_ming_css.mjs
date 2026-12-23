/**
 * 为独立子项目 `批命/` 生成构建期 Tailwind CSS（B4288）
 *
 * 背景（B4287 登记缺口）：`批命` 没有构建期 CSS —— 所有样式来自运行时
 * `https://cdn.tailwindcss.com`。离线/受限网络下**整页无样式**，但构建产物里一个 `.css` 都没有。
 *
 * 本脚本用**仓根已有的** `@tailwindcss/node`（v4）编译出静态 CSS：
 *   1. 扫描 `批命/{App.tsx,index.tsx,components,services,utils}` 里的**全部字符串字面量**，
 *      把其中空白分隔的 token 作为 candidate（宁可多喂，Tailwind 会忽略不认识的）；
 *   2. `compile('@import "tailwindcss";')` → `build(candidates)`；
 *   3. 写 `批命/tailwind.generated.css`（由 `批命/index.tsx` import，随 vite 打包成 dist/assets/*.css）。
 *
 * 用法：`node scripts/build_batch_ming_css.mjs`（UI 改动后重跑；产物入库）
 */
import fs from 'fs';
import path from 'path';
import { compile } from '../node_modules/@tailwindcss/node/dist/index.mjs';

const APP = '批命';
const OUT = path.join(APP, 'tailwind.generated.css');

function walk(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (['node_modules', 'dist', 'migrated_prompt_history'].includes(e.name)) continue;
      walk(p, acc);
    } else if (/\.(tsx?|html)$/.test(e.name)) {
      acc.push(p);
    }
  }
  return acc;
}

const files = walk(APP).filter((f) => !f.includes('tailwind.generated'));

const CANDIDATE = /[A-Za-z0-9_\-[\]\/.:%()!#,+*>~'"]+/g;
const candidates = new Set();
for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  // 抓所有引号内的字符串（'…'、"…"、`…`），把空白分隔的片段当 candidate
  for (const m of src.matchAll(/'([^'\n]{1,400})'|"([^"\n]{1,400})"|`([^`]{1,400})`/g)) {
    const body = m[1] ?? m[2] ?? m[3] ?? '';
    for (const tok of body.split(/\s+/)) {
      const t = tok.trim();
      if (!t || t.length > 120) continue;
      for (const c of t.match(CANDIDATE) || []) candidates.add(c);
    }
  }
}

const compiler = await compile('@import "tailwindcss";', { base: process.cwd(), onDependency() {} });
const css = compiler.build([...candidates]);

const header = '/* 自动生成：node scripts/build_batch_ming_css.mjs（勿手改，B4288） */\n';
fs.writeFileSync(OUT, header + css, 'utf8');
console.log(`[batch-ming-css] files=${files.length} candidates=${candidates.size} bytes=${(header + css).length} -> ${OUT}`);
