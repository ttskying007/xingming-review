#!/usr/bin/env node
/**
 * B4439 —— **龙脉绘制偏差**实测：渲染曲线（CatmullRom tension 0.35）离报告路径多远
 *
 * 判据：主脉 `maxM` 应远小于 1 个 DEM 网格（30m）——因为"用户看到的线"必须是引擎判定的那条脉。
 * 用法：node scripts/probe_b4439_vein_path_deviation.mjs [--json] ｜ 退出码 0/1/3
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');
/**
 * 判据：偏差按**网格比例**判（不是绝对米）——粗 DEM（gridCap 缩放，实测 227m）时 30m 的绝对阈值
 * 毫无意义。默认 `maxM <= 0.5 × 网格`；`VEIN_DEV_LIMIT_M` 可强制绝对阈值。
 */
const LIMIT_RATIO = Number(process.env.VEIN_DEV_RATIO ?? 0.5);
const ABS_LIMIT_M = process.env.VEIN_DEV_LIMIT_M ? Number(process.env.VEIN_DEV_LIMIT_M) : null;

const run = async () => {
  const cred = await (await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-probe-name': 'probe-b4439' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4439' }),
  })).json();
  if (!cred?.token) { console.error('login failed'); process.exit(3); }

  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4439' }, viewport: { width: 1500, height: 950 } });
  await ctx.addInitScript(({ t, u }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify(u));
    localStorage.setItem('xmsy_license_device', 'probe-b4439');
  }, { t: cred.token, u: cred.user });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 140)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const btn = page.locator(`button:has-text("${t}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(3000);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().click().catch(() => {});
    await page.waitForTimeout(600);
    const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
    if (await opt.count()) await opt.click().catch(() => {});
  }
  const dragon = page.locator('button', { hasText: '🐲 寻龙' }).first();
  await dragon.waitFor({ state: 'visible', timeout: 180000 }).catch(() => {});
  for (let i = 0; i < 240; i += 1) { if (!(await dragon.isDisabled().catch(() => true))) break; await page.waitForTimeout(500); }
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('🐲 寻龙'));
    b?.click();
  });
  await page.waitForFunction(() => (window.__yin3dDebug?.config?.dragonVeins?.length ?? 0) > 0, { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(2500);

  const dev = await page.evaluate(() => {
    const e = window.__yin3dDebug;
    if (!e?.getVeinPathDeviation) return null;
    try { return e.getVeinPathDeviation(); } catch { return null; }
  });
  if (!dev) {
    console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '引擎未暴露 getVeinPathDeviation（旧构建？）', errors: errors.length }));
    await browser.close();
    process.exit(3);
  }
  const main = dev.veins.find((v) => v.level === 'main') ?? dev.veins[0] ?? null;
  const cells = dev.cells ?? null;
  const limitM = ABS_LIMIT_M ?? (cells ? Math.max(15, Math.round(cells * LIMIT_RATIO)) : 30);
  const ok = !!main && main.maxM <= limitM && errors.length === 0;
  const out = { ok, limitM, cells, worstMaxM: dev.worstMaxM, main, veins: dev.veins.slice(0, 12), pageErrors: errors };
  writeFileSync(`${EVID}/_tmp_b4439_vein_path_deviation.json`, JSON.stringify(out, null, 2), 'utf8');
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok, mainMaxM: main?.maxM, mainP95M: main?.p95M, limitM, cells, ratio: cells && main ? Math.round((main.maxM / cells) * 100) / 100 : null, veins: dev.veins.length, errors: errors.length }));
  await browser.close();
  process.exit(ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
