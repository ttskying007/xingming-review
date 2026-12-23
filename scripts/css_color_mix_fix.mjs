/**
 * 构建后脚本：把 Tailwind 4 编译的 color-mix(in oklab, ...) 转成 rgba() 等价形式。
 *
 * 背景：Tailwind 4 把所有透明度修饰符（bg-slate-900/50、text-white/60、border-amber-500/30 等）
 * 编译为 `color-mix(in oklab, var(--color-xxx) N%, transparent)`。color-mix 需 Chrome 111+，
 * 360/QQ 旧内核（Chromium 80-86）整条规则被丢弃 → 透明背景/文字/边框不可见。
 *
 * 修复：利用 index.css @theme 中定义的 hex 色板（--color-xxx: #hex），把
 *   color-mix(in oklab, var(--color-slate-800) 50%, transparent)
 * 等价转换为
 *   rgba(30,41,59,0.5)
 * 旧浏览器直接解析 rgba，视觉一致。
 *
 * 用法：node scripts/css_color_mix_fix.mjs（已挂入 package.json build 命令末尾）
 */

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
// B3608：构建暂存目录可配（默认 dist）
const DIST_ASSETS = join(__dirname, '..', process.env.DIST_DIR || 'dist', 'assets');

/** 读取 src/index.css 的 @theme 与 :root 色板，建立颜色查找表（含自定义色与 shadcn 语义变量） */
function loadHexPalette() {
  const css = readFileSync(join(__dirname, '..', 'src', 'index.css'), 'utf-8');
  const palette = {};
  // @theme 中所有 --color-xxx 定义（含 astro-gold/nebula-violet/cosmic-* 等自定义色）
  const re = /--color-([a-zA-Z0-9-]+):\s*([^;]+);/g;
  let m;
  while ((m = re.exec(css)) !== null) palette[m[1]] = m[2].trim();
  // :root 中的 shadcn 语义变量（--primary/--destructive/--secondary/--foreground/--muted/--ring/--input 等）
  const rootRe = /--([a-zA-Z]+):\s*([^;]+);/g;
  while ((m = rootRe.exec(css)) !== null) {
    const val = m[2].trim();
    if (/^#[0-9a-fA-F]{3,8}$/.test(val) || /^rgba?\(/.test(val)) palette[m[1]] = val;
  }
  // Tailwind 默认 white/black（@theme 未显式定义时）
  if (!palette['white']) palette['white'] = '#ffffff';
  if (!palette['black']) palette['black'] = '#000000';
  return palette;
}

/** #rrggbb → "r,g,b" 字符串；#rgb 展开；带 alpha 的 #rrggbbaa 转 rgba 分量；rgba() 原样透传 */
function hexToRgb(hex) {
  if (hex.startsWith('rgba(')) {
    const inner = hex.slice(5, -1); // r,g,b,a
    const parts = inner.split(',').map((p) => p.trim());
    return `${parts[0]},${parts[1]},${parts[2]},${parts[3]}`;
  }
  if (hex.startsWith('rgb(')) {
    const inner = hex.slice(4, -1);
    return inner.split(',').map((p) => p.trim()).join(',');
  }
  let h = hex.replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length === 6) {
    return `${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)}`;
  }
  if (h.length === 8) {
    return `${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${(parseInt(h.slice(6, 8), 16) / 255).toFixed(3)}`;
  }
  return null;
}

/**
 * 把一条 color-mix(in oklab, X N%, transparent) 转为等价值：
 * - X = var(--color-xxx)：查色板 → rgba(r,g,b, N/100)
 * - X = currentcolor：无法静态求值，保留原样（仅 3 处，影响小）
 * - 其他（如 var(--color-xxx, fallback)）：尝试解析
 */
function convertMix(mixStr, palette) {
  const m = /color-mix\(in oklab,([^,]+),\s*transparent\)/.exec(mixStr);
  if (!m) return mixStr;
  const arg = m[1].trim(); // 例如 "var(--color-slate-800) 50%" 或 "var(--destructive) 20%" 或 "rgba(...) var(--tw-shadow-alpha)"
  // 支持 --color-xxx 与 shadcn 语义变量（--primary/--destructive 等，定义于 :root）
  const am = /var\(--(?:color-)?([a-zA-Z0-9-]+)\)\s+([0-9]+)%/.exec(arg);
  if (am) {
    const varName = am[1];
    const val = palette[varName];
    if (val) {
      const rgb = hexToRgb(val);
      if (rgb) {
        const alpha = Math.min(1, parseInt(am[2], 10) / 100);
        const alphaStr = Number.isInteger(alpha) ? alpha.toFixed(1) : String(alpha);
        return `rgba(${rgb},${alphaStr})`;
      }
    }
  }
  // shadow 模式：color-mix(in oklab, rgba(r,g,b,a) var(--tw-shadow-alpha), transparent)
  // 直接取 rgba 第一参数（shadow alpha 由 --tw-shadow-alpha 动态控制，取基色近似）
  const shadowM = /color-mix\(in oklab,\s*(rgba?\([^)]*\))\s+var\(--tw-shadow-alpha\),\s*transparent\)/.exec(mixStr);
  if (shadowM) return shadowM[1];
  // var(--color-xxx) 无百分比，或 currentcolor 保留
  const noPct = /var\(--(?:color-)?([a-zA-Z0-9-]+)\)/.exec(arg);
  if (noPct) {
    const val = palette[noPct[1]];
    if (val) {
      const rgb = hexToRgb(val);
      if (rgb) return `rgba(${rgb},1)`;
    }
  }
  return mixStr; // 无法转换，保留（编译仍兼容新浏览器）
}

/** 处理单个 CSS 文件：替换所有 color-mix（支持 var(--color-xxx) 一层括号嵌套） */
function fixFile(filePath, palette) {
  let css = readFileSync(filePath, 'utf-8');
  const before = (css.match(/color-mix\(in oklab/g) || []).length;
  if (before === 0) return { before, after: 0, converted: 0 };
  // 匹配 color-mix(in oklab, ...) 整体：内部允许 var(--x) 一层嵌套括号
  const MIX_RE = /color-mix\(in oklab,[^()]*(?:\([^()]*\)[^()]*)*\)/g;
  const converted = css.replace(MIX_RE, (mixStr) => convertMix(mixStr, palette));
  const after = (converted.match(/color-mix\(in oklab/g) || []).length;
  if (before !== after) writeFileSync(filePath, converted);
  return { before, after, converted: before - after };
}

// ── main ──
const palette = loadHexPalette();
const files = readdirSync(DIST_ASSETS).filter((f) => f.endsWith('.css'));
let total = 0, totalRemaining = 0;
for (const f of files) {
  const r = fixFile(join(DIST_ASSETS, f), palette);
  if (r.before > 0) {
    total += r.converted;
    totalRemaining += r.after;
    console.log(`[css-mix-fix] ${f}: ${r.before} → ${r.converted} 转换, ${r.after} 保留`);
  }
}
console.log(`[css-mix-fix] 合计转换 ${total} 处 color-mix → rgba（剩余 ${totalRemaining} 处保留）`);
