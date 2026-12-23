#!/usr/bin/env node
/**
 * B5096 —— **字号归一化前后，渲染结果必须一模一样**
 *
 * `src/index.css` 有全局字号地板：
 *     .text-\[8px\], .text-\[9px\] { font-size: 11px !important; }
 * 也就是说源码里 **1,337 处** `text-[8px]` / `text-[9px]` **全部被覆盖成 11px** ——
 * 它们没有任何视觉效果，却：①刷出 1,337 条 lint 警告；②让读者误以为那里是 8/9px。
 *
 * 本批把它们统一写成 `text-[11px]`（渲染等价），此探针就是**等价性证据**：
 * 采集面板上所有带文字元素的 `getComputedStyle().fontSize` **直方图**，
 * 改前/改后两次运行必须**逐键相等**。
 *
 * 用法：
 *   PROBE_OUT=docs/evidence/_tmp_b5096_font_before.json node scripts/probe_b5096_font_histogram.mjs
 *   （改代码 + 重新构建）
 *   PROBE_OUT=docs/evidence/_tmp_b5096_font_after.json  node scripts/probe_b5096_font_histogram.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5096_font.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 180_000);

const cred = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b5096' }),
})).json();
if (!cred.token) { console.error('登录失败'); process.exit(3); }

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ token, user }) => {
  localStorage.setItem('xmsy_license_token', token);
  localStorage.setItem('xmsy_license_user', JSON.stringify(user));
  localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5096' }));
}, { token: cred.token, user: cred.user });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(1500);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.getByRole('button', { name: t });
  if (await b.count()) { await b.first().click().catch(() => {}); break; }
}

const btn = page.locator('#calculate_btn');
if (!(await btn.count())) { console.error('找不到 #calculate_btn'); await browser.close(); process.exit(3); }
await btn.first().evaluate((el) => el.click());
const started = Date.now();
let ready = false;
while (Date.now() - started < WAIT) {
  const loading = await page.evaluate(() => {
    const b = document.querySelector('#calculate_btn');
    return b ? b.disabled : false;
  });
  if (!loading) { ready = true; break; }
  await page.waitForTimeout(1500);
}
if (!ready) { console.error('排盘未完成'); await browser.close(); process.exit(3); }

const openPanel = async (name) => {
  const el = page.getByText(name, { exact: true }).first();
  if (await el.count()) await el.evaluate((n) => n.click()).catch(() => {});
  await page.waitForTimeout(1500);
};

/** 采集：所有"有直属文字"的元素的 computed font-size 直方图 + 8/9px 类名计数 */
const sample = async () => page.evaluate(() => {
  const hist = {};
  let tinyClasses = 0;
  const all = document.querySelectorAll('body *');
  for (const el of all) {
    const cls = typeof el.className === 'string' ? el.className : '';
    if (/(^|\s)text-\[(8|9)px\]/.test(cls)) tinyClasses += 1;
    // 只统计"自己直接带文字"的元素，避免父容器重复计入
    let hasText = false;
    for (const n of el.childNodes) if (n.nodeType === 3 && String(n.textContent || '').trim()) { hasText = true; break; }
    if (!hasText) continue;
    const fs = getComputedStyle(el).fontSize || 'unknown';
    hist[fs] = (hist[fs] || 0) + 1;
  }
  return { hist, tinyClasses, total: all.length };
});

const panels = {};
for (const name of ['总览', '八字', '紫微']) {
  await openPanel(name);
  panels[name] = await sample();
}

fs.mkdirSync('docs/evidence', { recursive: true });
const out = { at: new Date().toISOString(), buildId: process.env.PROBE_BUILD_ID || null, panels, pageErrors };
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));

const tiny = Object.values(panels).reduce((a, p) => a + p.tinyClasses, 0);
console.log(JSON.stringify({ tinyClasses: tiny, panels: Object.fromEntries(Object.entries(panels).map(([k, v]) => [k, v.hist])), pageErrors }, null, 1));
await browser.close();
process.exit(pageErrors.length ? 1 : 0);
