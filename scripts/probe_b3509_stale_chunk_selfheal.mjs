/**
 * B3509 — 陈旧 chunk 自愈探针（补齐 unhandledrejection / vite:preloadError 两条通道）
 *
 * 线上实测（2026-10-22 23:5x）：`pageerror: TypeError: Failed to fetch dynamically imported module: /assets/report-*.js`
 * 出现 5 次，页面停 505 字符骨架 —— **既有的 B995 自愈从未触发**，因为 main.tsx 只监听 `error` 事件，
 * 而 React.lazy 的动态 import 失败是以「未处理的 Promise 拒绝」形式抛出的。
 *
 * 本探针验证两条新通道都会触发「一次性整页重载」：
 *   ① `window.dispatchEvent(new CustomEvent('vite:preloadError', { payload: { message: ... } }))`
 *   ② `Promise.reject(new TypeError('Failed to fetch dynamically imported module: ...'))`
 *
 * 用法：PROBE_BASE=http://127.0.0.1:3108 node scripts/probe_b3509_stale_chunk_selfheal.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = 'docs/evidence/_tmp_b3509_stale_chunk_selfheal.json';

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);

const buildId = await page.evaluate(() => document.querySelector('meta[name="build-id"]')?.getAttribute('content') ?? '');
const flagKey = `xmsy_chunk_reload_for_${buildId}`;

const result = { base: BASE, buildId, flagKey, preloadError: null, unhandledRejection: null };

/** 派发事件并观察是否发生整页重载（或写入一次性标记） */
async function trigger(kind) {
  const navPromise = page.waitForNavigation({ timeout: 8000 }).catch(() => null);
  if (kind === 'preload') {
    await page.evaluate(() => {
      const ev = new CustomEvent('vite:preloadError', { cancelable: true });
      // @ts-expect-error 注入 payload（Vite 真实事件带 payload.message）
      ev.payload = { message: 'Failed to fetch dynamically imported module: /assets/report-STALE.js' };
      window.dispatchEvent(ev);
    });
  } else {
    await page.evaluate(() => {
      // 不 catch → 触发 unhandledrejection
      void Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/processor-STALE.js'));
    });
  }
  const nav = await navPromise;
  await page.waitForTimeout(800);
  const flag = await page.evaluate((k) => sessionStorage.getItem(k), flagKey).catch(() => null);
  return { reloaded: !!nav, flag, url: page.url() };
}

result.preloadError = await trigger('preload');
if (!result.preloadError.reloaded && !result.preloadError.flag) {
  // 第一次没触发也继续测第二条通道（两者独立）
}
// 清标记后测第二条
await page.evaluate((k) => sessionStorage.removeItem(k), flagKey).catch(() => {});
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(1200);
result.unhandledRejection = await trigger('rejection');

// 防循环：标记已在场时再触发一次，**不应**再重载
const navPromise2 = page.waitForNavigation({ timeout: 5000 }).catch(() => null);
await page.evaluate(() => {
  void Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/processor-STALE2.js'));
});
const nav2 = await navPromise2;
result.loopGuard = { reloadedAgain: !!nav2, flagStill: await page.evaluate((k) => sessionStorage.getItem(k), flagKey).catch(() => null) };
result.ok = !!((result.preloadError.reloaded || result.preloadError.flag)
  && (result.unhandledRejection.reloaded || result.unhandledRejection.flag)
  && result.loopGuard.reloadedAgain === false);
writeFileSync(OUT, JSON.stringify(result, null, 2), 'utf8');
console.log(JSON.stringify(result, null, 2));
await browser.close();
process.exit(result.ok ? 0 : 1);
