#!/usr/bin/env node
/**
 * B4609 —— 为"陡坡水带三选一"的**决策**提供同场景对比图（不改默认）
 *
 * 做法：明孝陵跑一次分析 → 用 `engine.setExaggeration(v)` 依次设 2.5 / 2.0 / 1.5，
 * 各截一张画布图（同一相机、同一数据），落 `docs/evidence/_tmp_b4609_exag_<v>.png`，
 * 并在 JSON 里给出三张图的字节数与"关掉 hydrology 后"的对照，便于肉眼判断"尖刺"是否缓解。
 *
 * 用法：PROBE_TOMB=明孝陵 node scripts/probe_b4609_exag_compare.mjs
 * 退出码：0 采集完成；3 3D 未挂载。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const TOMB = process.env.PROBE_TOMB || '明孝陵';
const WAIT = Number(process.env.PROBE_WAIT_MS || 70000);
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4609', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 950 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4609' } });
await ctx.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4609', name: '探针' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4609');
}, cred.token);
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
await pg.waitForTimeout(2000);
for (const t of ['我知道了', '知道了']) {
  const x = pg.locator(`button:has-text("${t}")`).first();
  if (await x.count() && await x.isVisible().catch(() => false)) { await x.click().catch(() => {}); break; }
}
await pg.locator('button, a').filter({ hasText: /阴宅风水/ }).first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(2500);
const combo = pg.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).first();
if (await combo.count()) {
  await combo.click({ force: true }).catch(() => {});
  await pg.waitForTimeout(500);
  await pg.getByRole('option', { name: new RegExp(TOMB) }).first().click().catch(() => {});
}
const dragon = pg.locator('button', { hasText: '🐲' }).first();
for (let i = 0; i < 300; i++) { if (!(await dragon.isDisabled().catch(() => true))) break; await pg.waitForTimeout(400); }
await dragon.evaluate((el) => el.click()).catch(() => {});
await pg.waitForTimeout(WAIT);

const mounted = await pg.evaluate(() => !!(window.__yin3dDebug?.setExaggeration));
if (!mounted) { console.log('3D 未挂载（不适用）'); await browser.close(); process.exit(3); }
const box = await pg.evaluate(() => {
  const r = window.__yin3dDebug.renderer.domElement.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
});
const shots = {};
for (const v of [2.5, 2.0, 1.5]) {
  await pg.evaluate((vv) => window.__yin3dDebug.setExaggeration(vv), v);
  await pg.waitForTimeout(1200);
  const p = `docs/evidence/_tmp_b4609_exag_${String(v).replace('.', '_')}.png`;
  await pg.screenshot({ path: p, clip: box });
  shots[v] = { path: p, bytes: fs.statSync(p).size };
}
// 对照：同夸张下关掉 hydrology（尖刺来源）
await pg.evaluate(() => window.__yin3dDebug.setLayerVisible('hydrology', false));
await pg.waitForTimeout(900);
const pOff = 'docs/evidence/_tmp_b4609_exag_2_5_no_hydrology.png';
await pg.screenshot({ path: pOff, clip: box });
shots.hydrologyOff = { path: pOff, bytes: fs.statSync(pOff).size };

const out = {
  at: new Date().toISOString(), tomb: TOMB, shots, errs,
  note: 'B4609：同场景三档夸张对比（2.5 / 2.0 / 1.5）+ 关掉 hydrology 的对照，供"陡坡水带三选一"决策使用；未改任何默认值',
};
fs.writeFileSync('docs/evidence/_tmp_b4609_exag_compare.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ tomb: TOMB, shots: Object.keys(shots), errs: errs.length }));
await browser.close();
