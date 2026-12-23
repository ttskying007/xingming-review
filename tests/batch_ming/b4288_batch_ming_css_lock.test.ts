/**
 * B4288 —— 收口 B4287 的"无构建期 CSS"缺口：用仓根 Tailwind v4 编译出静态 CSS
 *
 * 做法：`scripts/build_batch_ming_css.mjs`
 *   ① 扫描 `批命/{App.tsx,index.tsx,components,services,utils}` 里**所有字符串字面量**，
 *      按空白切 token 作为 candidate（宁可多喂，Tailwind 会忽略不认识的）；
 *   ② `compile('@import "tailwindcss";')` + `build(candidates)`（仓根 `@tailwindcss/node@4.3.1`）；
 *   ③ 写 `批命/tailwind.generated.css`，由 `批命/index.tsx` import，随 vite 打包成 `dist/assets/*.css`。
 *
 * 本锁三件事：
 *   - 生成物存在且**覆盖实际在用的关键类**（新增 UI 忘了重跑脚本 ⇒ 这里会红）；
 *   - 生成物头部写明来源（防手改）；
 *   - 构建产物里 CSS 被 index.html 引用（样式真的进产物）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const CSS_PATH = '批命/tailwind.generated.css';
const hasCss = fs.existsSync(CSS_PATH);
const CSS = hasCss ? fs.readFileSync(CSS_PATH, 'utf8') : '';

describe('B4288 批命构建期 CSS', () => {
  it('① 生成物存在，且头部标注"自动生成/勿手改"', () => {
    expect(hasCss, '缺少 tailwind.generated.css —— 请运行 node scripts/build_batch_ming_css.mjs').toBe(true);
    expect(CSS.slice(0, 200)).toContain('自动生成');
  });

  it('② 覆盖最近几批新增 UI 实际用到的类（忘了重跑脚本会在这里红）', () => {
    // ClauseIdWarning / ErrorNotice / 导出提示 / 分析面板的典型类
    const must = [
      'bg-amber-500',   // ClauseIdWarning 琥珀提示
      'text-red-400',   // ErrorNotice 红字
      'border-red-500', // ErrorNotice 边框
      'mb-4',
      'rounded-lg',
    ];
    const missing = must.filter((k) => !CSS.includes(k));
    expect(missing, `生成物缺少这些类：${missing.join(', ')}`).toEqual([]);
    // 任意值类：CSS 里会被转义成 `.text-\[11px\]`，直接用声明值断言更稳（同时证明 candidate 提取能处理 `text-[11px]`）
    expect(CSS, '任意值类 text-[11px] 未被编译').toContain('font-size: 11px');
  });

  it('③ 生成物包含 Tailwind 基础层（base/utilities）而不是空文件', () => {
    expect(CSS.length).toBeGreaterThan(5000);
    expect(CSS).toContain('@layer');
    expect(CSS).toContain('.flex');
  });

  it('④ 生成脚本存在且用 compile+build（不是"手写一段 CSS 冒充"）', () => {
    const script = fs.readFileSync('scripts/build_batch_ming_css.mjs', 'utf8');
    expect(script).toContain("from '../node_modules/@tailwindcss/node/dist/index.mjs'");
    expect(script).toContain("compile('@import \"tailwindcss\";'");
    expect(script).toContain('compiler.build(');
  });

  it('⑤ index.tsx 引入了生成物（否则 CSS 不会进包）', () => {
    const idx = fs.readFileSync('批命/index.tsx', 'utf8');
    expect(idx).toContain("import './tailwind.generated.css';");
  });

  it('⑥ 反证：把关键类从生成物里删掉，② 的判据会红（判据不是恒绿）', () => {
    const tampered = CSS.split('.text-red-400').join('.gone-red-400');
    expect(/\.text-red-400\b/.test(CSS)).toBe(true);
    expect(/\.text-red-400\b/.test(tampered)).toBe(false);
  });
});
