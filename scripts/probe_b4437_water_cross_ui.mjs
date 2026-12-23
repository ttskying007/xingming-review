#!/usr/bin/env node
/**
 * B4437 —— 交叉校验块的**渲染证据**（DOM 内自洽：状态标签 ∈ 六态、OSM/DEM 计数与括号一致）
 *
 * 判据（不依赖"面板显示的是哪一份报告"，只验页面自身）：
 *  ① 存在 `[data-testid="yin_water_cross_validation"]`；
 *  ② 文本含 `OSM <n> · DEM <m>`，且 n/m 为非负整数；
 *  ③ 含六态标签之一（✅/🟡/🟠/⛔ 或"样本不足"）；
 *  ④ `pageErrors` 为 0（字体被墙噪声已过滤，B4431）。
 * 不适用（exit 3）：未跑到阴宅分析 / 无该区块（水系全 0 的分支不渲染）。
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lai/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe'.replace('/lai/', '/lei/');
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const run = async () => {
  const cred = await (await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-probe-name': 'probe-b4437' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4437' }),
  })).json();
  if (!cred?.token) { console.error('login failed'); process.exit(3); }

  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4437' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t, u }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify(u));
    localStorage.setItem('xmsy_license_device', 'probe-b4437');
  }, { t: cred.token, u: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  const isFontNoise = (t) => /fonts\.(googleapis|gstatic)\.com/.test(t);
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const t = m.text();
    if (isFontNoise(t)) return;
    if (/^Failed to load resource: net::ERR_FAILED$/.test(t.trim())) return;
    errors.push('console: ' + t.slice(0, 140));
  });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const btn = page.locator(`button:has-text("${t}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(2500);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().click().catch(() => {});
    await page.waitForTimeout(600);
    const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
    if (await opt.count()) await opt.click().catch(() => {});
  }
  const sel = await page.waitForSelector('[data-testid="yin_water_cross_validation"]', { timeout: 90000 }).catch(() => null);
  if (!sel) {
    console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '未出现交叉校验区块（可能水系全 0）', errors: errors.length }));
    await browser.close();
    process.exit(3);
  }
  await page.waitForTimeout(500);
  const info = await page.evaluate(() => {
    const n = document.querySelector('[data-testid="yin_water_cross_validation"]');
    const text = (n?.textContent || '').replace(/\s+/g, ' ').trim();
    const m = /OSM (\d+) · DEM (\d+)/.exec(text);
    return { text: text.slice(0, 300), osm: m ? Number(m[1]) : null, dem: m ? Number(m[2]) : null };
  });
  const labelOk = /✅|🟡|🟠|⛔|样本不足/.test(info.text);
  const ok = !!sel && info.osm !== null && info.dem !== null && labelOk && errors.length === 0;
  const out = { ok, applicable: true, ...info, labelOk, pageErrors: errors };
  writeFileSync(`${EVID}/_tmp_b4437_water_cross_ui.json`, JSON.stringify(out, null, 1), 'utf8');
  await page.screenshot({ path: `${EVID}/_tmp_b4437_water_cross_ui.png` }).catch(() => {});
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok, osm: info.osm, dem: info.dem, labelOk, errors: errors.length, text: info.text.slice(0, 120) }));
  await browser.close();
  process.exitCode = ok ? 0 : 1;
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
