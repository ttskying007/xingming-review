/**
 * B4287 —— `批命/index.html` 里的 **importmap** 与 **运行时 Tailwind CDN**（部署形态风险）
 *
 * 取证（本批实测）：
 *   - `批命/dist/assets/` 里 **没有任何 `.css`** ⇒ 全部样式来自运行时 `https://cdn.tailwindcss.com`；
 *   - `dist/index.html` 仍带着 `<script type="importmap">`，把 `react` 映射到
 *     `https://esm.sh/react@19.0.0`，而应用实际打包的是 **React 18**（`批命/package.json`），
 *     还包含 `vite` / `@vitejs/plugin-react` 这类浏览器无意义的映射。
 *
 * 本批处置（安全的那一半，不改样式体系）：
 *   ① **删除 importmap** —— 生产构建里裸导入已被 Vite 重写，它平时无用；一旦有运行时裸导入残留，
 *      就会拉进 React 19 形成**双实例**（正是 B4275/B4278 撞过的那类错误）；
 *   ② 给 Tailwind CDN `<script>` 加 `onerror` 留痕 —— **样式依赖外部 CDN** 这件事必须可诊断；
 *   ③ 把"没有构建期 CSS"登记为**已知缺口**（台账 1603），不假装已解决。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';

const SRC_HTML = fs.readFileSync('批命/index.html', 'utf8');
const DIST_HTML = fs.existsSync('批命/dist/index.html') ? fs.readFileSync('批命/dist/index.html', 'utf8') : '';
const hasDist = Boolean(DIST_HTML);

describe('B4287 index.html 部署形态', () => {
  it('① 源 index.html 不再有 importmap（react→esm.sh 19 的映射必须消失）', () => {
    expect(SRC_HTML).not.toContain('importmap');
    expect(SRC_HTML).not.toContain('esm.sh/react');
  });

  it('② B4288 起：不再依赖运行时 Tailwind CDN（源头已本地化）', () => {
    // 迁移说明：原断言要求"CDN 失败要留痕"——因为那时样式全靠 CDN。
    // B4288 用仓根 Tailwind v4 编译出静态 CSS 后，CDN 已被移除；判据迁移为"必须不依赖 CDN"。
    expect(SRC_HTML).not.toContain('cdn.tailwindcss.com');
  });

  it('③ 构建产物同样不带 importmap，且不再引用 CDN', () => {
    if (!hasDist) return;
    expect(DIST_HTML).not.toContain('importmap');
    expect(DIST_HTML).not.toContain('cdn.tailwindcss.com');
  });

  it('④ B4288 已收口：构建产物**有** CSS（原"无 CSS"缺口已修）', () => {
    if (!hasDist) return;
    const assetsDir = '批命/dist/assets';
    if (!fs.existsSync(assetsDir)) return;
    const css = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
    // 迁移说明：本断言原先登记"没有 CSS"这一缺陷；B4288 用仓根 Tailwind v4 编译出静态 CSS 后，
    // 判据按能力迁移为"必须有 CSS"，且 dist/index.html 必须引用它。
    expect(css.length, '构建产物缺少 CSS（样式会退化为无样式）').toBeGreaterThan(0);
    expect(DIST_HTML).toMatch(/href="\/assets\/index-[^"]+\.css"/);
  });

  it('④b 样式不再依赖运行时 CDN（dist/index.html 不得出现 cdn.tailwindcss.com）', () => {
    if (!hasDist) return;
    expect(DIST_HTML).not.toContain('cdn.tailwindcss.com');
  });

  it('⑤ 反证：importmap 文本若被加回会被 ① 抓到（同一判据两种输入）', () => {
    const tampered = SRC_HTML + '\n<script type="importmap">{"imports":{}}</script>';
    expect(tampered).toContain('importmap');
    expect(SRC_HTML).not.toContain('importmap');
  });
});
