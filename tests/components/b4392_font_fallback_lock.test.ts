/**
 * B4392 —— 外部字体取不到时，界面**不许悄悄退化成通用 serif/sans**
 *
 * 实测（无头浏览器，本机）：`fonts.gstatic.com` 的 woff2 请求 `net::ERR_FAILED`
 * （`--no-proxy-server` 也拦不住系统级隧道；国内真实用户大概率同样取不到 Google Fonts）
 * ⇒ 探针里 `webfontFailed: ["Outfit"]`。设计稿指定的 Cinzel / Noto Serif SC / Outfit 在多数环境**根本没生效**。
 *
 * 三处问题（同一类：字体栈被复制/顺序错/被写死）：
 *  ① `--font-serif` 只写 `"Cinzel","Noto Serif SC", serif` ⇒ 取不到时直接落**通用 serif**（Windows 上是 Times/SimSun 的随机结果）；
 *  ② `--font-sans` 把 `sans-serif` **写在具名字体之前**（后面还有 "Segoe UI"/"Noto Sans CJK SC" ⇒ 永远走不到）；
 *  ③ `AppLayout.tsx` 里 `fontFamily: '"Outfit", "Inter", system-ui, sans-serif'` 写死了**第二份栈**
 *     —— 改 CSS 不会跟着变（实测改完后标题仍渲染旧栈）。
 *
 * 判据：
 *  ① CSS：衬线栈必须含 `SimSun`/`Songti SC`/`Source Han Serif` 等**具名**中文衬线，且泛型在**最后**；
 *  ② CSS：无衬线栈里 `sans-serif` 不许出现在具名字体之前；`@theme inline` 的栈也要带中文兜底；
 *  ③ `AppLayout` 不许再写死字体栈（必须 `var(--font-sans)`）；
 *  ④ 探针证据（若已存档）：`serifHasNamedBeforeGeneric && sansHasNamedBeforeGeneric`，且 `pageErrors` 为空。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const CSS = fs.readFileSync('src/index.css', 'utf8');
const LAYOUT = fs.readFileSync('src/components/layout/AppLayout.tsx', 'utf8');

const parseStack = (decl: string) =>
  decl.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
const GENERIC = /^(serif|sans-serif|system-ui|ui-serif|ui-sans-serif|cursive|fantasy|monospace)$/i;

const stackOf = (name: string): string[] => {
  const m = CSS.match(new RegExp(`--${name}:\\s*([^;]+);`));
  expect(m, `缺少 --${name}`).toBeTruthy();
  return parseStack(m![1]);
};

describe('B4392 字体兜底', () => {
  it('① 衬线栈含具名中文衬线，且泛型在最后', () => {
    const st = stackOf('font-serif');
    expect(st.some((f) => /SimSun|Songti SC|STSong|Source Han Serif|Noto Serif CJK SC/i.test(f))).toBe(true);
    const gi = st.findIndex((f) => GENERIC.test(f));
    expect(gi).toBe(st.length - 1);            // 泛型只能出现一次且在最末
  });

  it('② 无衬线栈：泛型不得排在具名字体之前（原实现就错在这里）', () => {
    const st = stackOf('font-sans');
    const gi = st.findIndex((f) => GENERIC.test(f));
    expect(gi).toBeGreaterThan(0);
    expect(st.slice(0, gi).some((f) => /PingFang|YaHei|Segoe UI/i.test(f))).toBe(true);
    // @theme inline 里那份栈也必须带中文兜底（原来是 'Geist Variable', sans-serif）
    const themeBlock = CSS.slice(CSS.indexOf('@theme inline'));
    expect(themeBlock).toContain('PingFang SC');
  });

  it('③ AppLayout 不许写死字体栈（同一不变量的第二份副本）', () => {
    expect(LAYOUT).toContain("fontFamily: 'var(--font-sans)'");
    expect(LAYOUT).not.toMatch(/fontFamily:\s*'"Outfit"/);
  });

  it('④ 探针证据（若已存档）：两栈都以具名字体开头，且无页面错误', () => {
    const f = 'docs/evidence/_tmp_b4392_font_fallback.json';
    if (!fs.existsSync(f)) return;
    const j = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(j.pageErrors).toEqual([]);
    expect(j.serifHasNamedBeforeGeneric).toBe(true);
    expect(j.sansHasNamedBeforeGeneric).toBe(true);
    expect(String(j.serifStack)).toContain('SimSun');
  });
});
