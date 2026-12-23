#!/usr/bin/env node
/** B4516 —— 紫微「综合分构成」真机取证（内容级：`[data-testid=ziwei_score_breakdown]` 出现且含权重百分比） */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4516_ziwei_breakdown.json';
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({ deviceId: 'probe-b4516', userId: 'probe-b4516', grants: [{ module: 'mingli', expiresAt: Date.now() + 3600_000 }], iat: now, exp: now + 3600 }));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;
const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1500, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4516' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4516', name: 'probe-b4516' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4516');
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
await pg.locator('button, a').filter({ hasText: /^紫微/ }).first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(3000);
const box = pg.locator('[data-testid="ziwei_score_breakdown"]').first();
const found = await box.count();
const text = found ? String(await box.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 200) : null;
const out = { found: found > 0, text, errs, ok: found > 0 && /命宫/.test(text ?? '') && /\d+%/.test(text ?? '') && errs.length === 0 };
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, found: out.found, text: out.text, errs }));
await br.close();
process.exit(out.ok ? 0 : 1);
