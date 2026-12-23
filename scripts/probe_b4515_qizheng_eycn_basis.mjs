#!/usr/bin/env node
/**
 * B4515 —— 七政「恩用仇难」逐星依据真机取证
 * 判据（内容级）：果老星宗面板出现 `[data-testid=qizheng_eycn_basis]`，且文本含「命度主（体星）」与至少三条「（生我者恩）/（克我者难）」类依据。
 */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4515_eycn_basis.json';
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({
  deviceId: 'probe-b4515', userId: 'probe-b4515',
  grants: [{ module: 'mingli', expiresAt: Date.now() + 3600_000 }], iat: now, exp: now + 3600,
}));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;
const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1500, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4515' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4515', name: 'probe-b4515' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4515');
}, { t: token });
const pg = await ctx.newPage();
const errs = [];
pg.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
await pg.goto(BASE, { waitUntil: 'domcontentloaded' });
await pg.waitForTimeout(2000);
for (const t of ['我知道了', '知道了']) {
  const x = pg.locator(`button:has-text("${t}")`).first();
  if (await x.count() && await x.isVisible().catch(() => false)) { await x.click().catch(() => {}); break; }
}
await pg.locator('#calculate_btn').first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(1500);
await pg.waitForFunction(() => { const el = document.querySelector('#calculate_btn'); return !el || !el.disabled; }, { timeout: 300000 }).catch(() => {});
await pg.locator('button, a').filter({ hasText: /果老星宗/ }).first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(3000);
const box = pg.locator('[data-testid="qizheng_eycn_basis"]').first();
const found = await box.count();
const text = found ? String(await box.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400) : null;
const reasons = (text?.match(/（(生我者恩|克我者难|同我者用|我生者泄|我克者仇)）/g) ?? []).length;
const out = {
  found: found > 0, reasons, text, errs,
  ok: found > 0 && (text ?? '').includes('命度主（体星）') && reasons >= 3 && errs.length === 0,
};
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, found: out.found, reasons: out.reasons, errs }));
await br.close();
process.exit(out.ok ? 0 : 1);
