#!/usr/bin/env node
/** B4517 —— 阴宅「分数构成」真机取证：选中穴位 → 展开 → `[data-testid=yin_score_explanation]` 含「加权」「=」 */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4517_yin_score_explanation.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 70000);
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({ deviceId: 'probe-b4517', userId: 'probe-b4517', grants: [{ module: 'fengshui', expiresAt: Date.now() + 3600_000 }, { module: 'fs_yin', expiresAt: Date.now() + 3600_000 }, { module: 'mingli', expiresAt: Date.now() + 3600_000 }], iat: now, exp: now + 3600 }));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;
const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1600, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4517' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4517', name: 'probe-b4517' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4517');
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
await pg.locator('button, a').filter({ hasText: /阴宅风水/ }).first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(2500);
const combo = pg.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).first();
if (await combo.count()) {
  await combo.click({ force: true }).catch(() => {});
  await pg.waitForTimeout(400);
  await pg.getByRole('option', { name: /秦始皇陵/ }).first().click().catch(() => {});
}
const dragon = pg.locator('button', { hasText: '🐲' }).first();
for (let i = 0; i < 300; i++) if (!(await dragon.isDisabled().catch(() => true))) break; else await pg.waitForTimeout(400);
await dragon.evaluate((el) => el.click()).catch(() => {});
await pg.waitForTimeout(WAIT);
// 展开第 1 个候选穴
const head = pg.locator('button', { hasText: /穴位 #1/ }).first();
if (await head.count()) await head.evaluate((el) => el.click()).catch(() => {});
await pg.waitForTimeout(1500);
const box = pg.locator('[data-testid="yin_score_explanation"]').first();
const found = await box.count();
const text = found ? String(await box.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 220) : null;
const out = { found: found > 0, text, errs, ok: found > 0 && /加权/.test(text ?? '') && /=/.test(text ?? '') && errs.length === 0 };
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, found: out.found, text: out.text, errs }));
await br.close();
process.exit(out.ok ? 0 : (found ? 1 : 3));
