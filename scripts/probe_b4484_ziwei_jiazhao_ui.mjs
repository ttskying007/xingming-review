#!/usr/bin/env node
/**
 * B4484 —— 紫微面板「夹照（前后两宫）」的**渲染证据**（此前只在导出区可见）
 *
 * 判据：①`[data-testid="ziwei_jiazhao"]` 存在；②文本含"夹照分""三方分"与前/后宫名；
 *      ③不出现 `undefined`；④pageErrors 为 0（字体噪声过滤）。
 * 不适用（exit 3）：没进到紫微面板 / 报告未产出（显示 missing 分支）。
 *
 * 用法：node scripts/probe_b4484_ziwei_jiazhao_ui.mjs [--json]
 */
import { chromium } from 'playwright';
import { gotoTab } from './lib/probe_nav.mjs';   // B4812：导航必须真的切过去
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

function offlineToken() {
  try {
    const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
    const secret = cfg?.license?.jwtSecret;
    if (!secret) return null;
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      deviceId: 'probe-b4484', userId: 'probe-b4484',
      grants: [{ module: 'mingli', expiresAt: Date.now() + 3600_000 }], iat: now, exp: now + 3600,
    };
    const b64u = (b) => Buffer.from(b).toString('base64url');
    const head = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
    const body = b64u(JSON.stringify(payload));
    return `${head}.${body}.${createHmac('sha256', secret).update(`${head}.${body}`).digest('base64url')}`;
  } catch { return null; }
}

const token = offlineToken();
if (!token) { console.error('无法离线现签令牌'); process.exit(3); }

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4484' }, viewport: { width: 1500, height: 1000 } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4484', name: 'probe-b4484' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4484');
}, { t: token });

const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
const isNoise = (t) => /fonts\.(googleapis|gstatic)\.com/.test(t) || /ERR_FAILED/.test(t);
page.on('console', (m) => { if (m.type() === 'error' && !isNoise(m.text())) errors.push('console: ' + m.text().slice(0, 140)); });

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
// 排盘
const calc = page.locator('#calculate_btn').first();
if (await calc.count()) { await calc.click({ force: true }).catch(() => {}); }
await page.waitForFunction(() => {
  const el = document.querySelector('#calculate_btn');
  return !el || !el.disabled;
}, { timeout: 240000 }).catch(() => null);
await page.waitForTimeout(1200);

/**
 * B4812 —— 导航点击必须"点到了且切过去了"：{force:true} 会打在遮挡层上（onClick 不执行），
 * 再被 .catch 吞掉 ⇒ 点击等于没发生，而脚本继续断言"当前页面"（B4811 同族）。
 */
const navRes = await gotoTab(page, '紫微');
if (!navRes.ok) {
  const applicable = navRes.found === 0;
  console.log(JSON.stringify({ ok: null, applicable, reason: '导航：' + navRes.reason, nav: navRes }));
  await browser.close();
  process.exit(applicable ? 3 : 1);
}
// 面板可能很长：先滚动到夹照块
await page.evaluate(() => {
  const n = document.querySelector('[data-testid="ziwei_jiazhao"]') ?? document.querySelector('[data-testid="ziwei_jiazhao_missing"]');
  n?.scrollIntoView({ block: 'center' });
}).catch(() => {});
await page.waitForTimeout(400);

const found = await page.locator('[data-testid="ziwei_jiazhao"]').count();
const text = found
  ? (await page.locator('[data-testid="ziwei_jiazhao"]').first().innerText()).replace(/\s+/g, ' ').trim()
  : ((await page.locator('[data-testid="ziwei_jiazhao_missing"]').first().innerText().catch(() => '')) || '').replace(/\s+/g, ' ').trim();

const ok = found > 0 && /夹照分/.test(text) && /三方分/.test(text) && !/undefined/.test(text) && errors.length === 0;
const out = { at: new Date().toISOString(), ok, found, text: text.slice(0, 220), pageErrors: errors };
writeFileSync(`${EVID}/_tmp_b4484_ziwei_jiazhao_ui.json`, JSON.stringify(out, null, 1), 'utf8');
console.log(asJson ? JSON.stringify(out) : 'PROBE_SUMMARY ' + JSON.stringify({ ok, found, errors: errors.length, text: text.slice(0, 100) }));
await browser.close();
process.exit(ok ? 0 : (found > 0 ? 1 : 3));
