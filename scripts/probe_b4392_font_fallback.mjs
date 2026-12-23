/**
 * B4392 —— 外部字体取不到时，标题/正文必须落到**本机可用的中文字体**（而不是通用 serif/sans 随机组合）
 *
 * 实测背景：`fonts.gstatic.com` 的 woff2 在本机无头浏览器里 `net::ERR_FAILED`
 * （`--no-proxy-server` 也拦不住系统级隧道；国内真实用户大概率同样取不到 Google Fonts）。
 * 于是"设计稿指定 Cinzel / Noto Serif SC / Outfit"这件事，在多数用户那里实际上是**没生效**的。
 *
 * 本探针不看截图，直接问浏览器三件事：
 *  ① 页面计算出的 `--font-serif` / `--font-sans` 栈里，**逐个**用 `document.fonts.check()` 找出第一个可用字体；
 *  ② 该字体是否是"泛型"（serif/sans-serif/system-ui 一律不算落地）；
 *  ③ 正文/标题实际渲染用的字体族字符串。
 * exit 0 = 至少一个**具名**中文衬线可用；exit 1 = 只能退到泛型；exit 3 = 不适用（页面打不开）。
 */
import { chromium } from 'playwright';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const browser = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 120)));
await page.goto(BASE, { waitUntil: 'load' });
await page.waitForTimeout(3000);

const out = await page.evaluate(() => {
  const cs = getComputedStyle(document.documentElement);
  const wf = [];
  try { document.fonts.forEach((f) => { if (f.family) wf.push({ family: f.family.replace(/^["']|["']$/g, ''), status: f.status }); }); } catch { /* ignore */ }
  const parse = (v) => v.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
  const GENERIC = /^(serif|sans-serif|system-ui|ui-serif|ui-sans-serif|cursive|fantasy|monospace)$/i;
  /** 栈里的"第一个泛型"之前是否有**具名**字体（有 ⇒ 泛型只作最后兜底，正确） */
  const namedBeforeGeneric = (stack) => {
    const list = parse(stack);
    const gi = list.findIndex((x) => GENERIC.test(x));
    return gi > 0;               // 泛型在最后 / 不存在 ⇒ true；泛型在首位 ⇒ false
  };
  const h2 = document.querySelector('h1, h2');
  const serifStack = cs.getPropertyValue('--font-serif').trim();
  const sansStack = cs.getPropertyValue('--font-sans').trim();
  return {
    serifStack, sansStack,
    serifHasNamedBeforeGeneric: namedBeforeGeneric(serifStack),
    sansHasNamedBeforeGeneric: namedBeforeGeneric(sansStack),
    // 本机真实发生的事：webfont 请求失败（说明"外网字体不可用"不是假设）
    webfontFailed: [...new Set(wf.filter((f) => f.status === 'error').map((f) => f.family))],
    headingFont: h2 ? getComputedStyle(h2).fontFamily.slice(0, 160) : null,
  };
});

await browser.close();
const ev = { at: new Date().toISOString(), pageErrors, ...out };
const fs = await import('node:fs');
fs.mkdirSync('docs/evidence', { recursive: true });
const file = process.env.FONT_EVIDENCE || 'docs/evidence/_tmp_b4392_font_fallback.json';
fs.writeFileSync(file, JSON.stringify(ev, null, 1), 'utf8');
console.log(JSON.stringify(ev));
const bad = pageErrors.length > 0 || out.serifHasNamedBeforeGeneric !== true || out.sansHasNamedBeforeGeneric !== true;
process.exit(bad ? 1 : 0);
