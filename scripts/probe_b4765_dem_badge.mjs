#!/usr/bin/env node
/**
 * B4765b —— 地形来源徽标的**真机渲染证据**（不注入：用工具栏把数据源切成"合成地形（离线）"）。
 *
 * 为什么不用 route 注入：阴宅分析请求由 **Web Worker** 发出，Playwright `page.route` 拦不到
 * （实测 routeHits 0）。改用 UI 正路：`SelectItem value="synthetic"` ⇒ 报告里 `dem.metadata.synthetic=true`。
 * 退出码 0/1/3（找不到数据源下拉 ⇒ 不适用）。
 */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4765_dem_badge.json';
const { token, user } = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4765' });

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, extraHTTPHeaders: { 'x-probe': '1' } });
await ctx.addInitScript(({ t, u }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify(u));
  localStorage.setItem('xmsy_license_device', 'probe-b4765');
}, { t: token, u: user });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

await page.goto(BASE, { waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
for (const t of ['我知道了', '知道了']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
await page.waitForTimeout(2500);

// 数据源 → 合成地形（离线）
let picked = false;
const trig = page.locator('button[role="combobox"]').filter({ hasText: /自动（多源优先）|高精度|标准|合成地形/ }).first();
if (await trig.count()) {
  await trig.click().catch(() => {});
  await page.waitForTimeout(400);
  const opt = page.getByRole('option', { name: /合成地形/ }).first();
  if (await opt.count()) { await opt.click().catch(() => {}); picked = true; }
  await page.waitForTimeout(400);
}
if (!picked) { console.log(JSON.stringify({ ok: false, applicable: false, reason: '未找到数据源下拉' })); await browser.close(); process.exit(3); }

const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
if (await combo.count()) {
  await combo.first().click().catch(() => {});
  await page.waitForTimeout(600);
  await page.getByRole('option', { name: /秦始皇陵/ }).first().click().catch(() => {});
}
// 选了数据源之后**必须重新跑一次**（名墓自动开跑用的是旧源）
const runBtn = page.locator('button', { hasText: /🐲 寻龙|开始分析/ }).first();
if (await runBtn.count()) await runBtn.click({ force: true }).catch(() => {});
const t0 = Date.now();
while (Date.now() - t0 < 150000) {
  const dis = await page.locator('button:has-text("寻龙")').first().isDisabled().catch(() => true);
  if (!dis) break;
  await page.waitForTimeout(1000);
}
await page.waitForTimeout(1500);
const badge = page.locator('[data-testid="yin_dem_badge"]').first();
const count = await badge.count();
// innerText 对"容器被 display:none 隐藏"会返回空串；这里读 textContent 并单独记可见性
const text = count ? (await badge.textContent().catch(() => '') ?? '').trim() : '';
const visible = count ? await badge.isVisible().catch(() => false) : false;
const testids = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid]')).map(e => e.getAttribute('data-testid')).slice(0, 40));
const bodyText = await page.locator('body').innerText().catch(() => '');
const ok = count > 0 && /合成地形/.test(text) && /仅供演示/.test(text) && errors.length === 0;
const out = { visible, testids, bodyHasSynthetic: /合成地形|仅供演示/.test(bodyText), at: new Date().toISOString(), method: 'ui-select synthetic (no injection)', picked, badgeCount: count, text, ok, errors: errors.slice(0, 3) };
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ ok, badgeCount: count, text: text.slice(0, 70), errors: errors.length }));
await browser.close();
process.exit(ok ? 0 : 1);
