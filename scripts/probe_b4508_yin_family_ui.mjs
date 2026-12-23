#!/usr/bin/env node
/**
 * B4508 —— 阴宅「家庭成员」真机取证（内容级）
 * 阴宅 → 加成员（属相 马）→ 选历史名墓（秦始皇陵）→ 🐲寻龙 → 断言 `[data-testid=yin_family_fit]` 出现。
 */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4508_yin_family.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 90000);
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({
  deviceId: 'probe-b4508', userId: 'probe-b4508',
  grants: [{ module: 'fengshui', expiresAt: Date.now() + 3600_000 }, { module: 'fs_yin', expiresAt: Date.now() + 3600_000 }, { module: 'mingli', expiresAt: Date.now() + 3600_000 }],
  iat: now, exp: now + 3600,
}));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;
const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1600, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4508' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4508', name: 'probe-b4508' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4508');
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
await pg.waitForTimeout(3000);
const bar = pg.locator('[data-testid="yin_family_bar"]').first();
const hasBar = (await bar.count()) > 0;
let added = false, fitText = null;
if (hasBar) {
  await pg.locator('[data-testid="yin_family_add"]').first().click({ force: true }).catch(() => {});
  const chip = pg.locator('[data-testid="yin_family_chip_0"]').first();
  added = (await chip.count()) > 0;
  if (added) {
    // B4524 起成员条有两个 select：第一个是「属相/生日」，第二个才是属相
    const sel = chip.locator('select').nth(1);
    if (await sel.count()) await sel.selectOption({ label: '马' }).catch(() => {});
    // 选历史名墓：秦始皇陵
    const combo = pg.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).first();
    if (await combo.count()) {
      await combo.click({ force: true }).catch(() => {});
      await pg.waitForTimeout(500);
      await pg.getByRole('option', { name: /秦始皇陵/ }).first().click().catch(() => {});
    }
    // 🐲 寻龙
    const dragon = pg.locator('button', { hasText: '🐲' }).first();
    for (let i = 0; i < 300; i++) if (!(await dragon.isDisabled().catch(() => true))) break; else await pg.waitForTimeout(400);
    await dragon.evaluate((el) => el.click()).catch(() => {});
    await pg.waitForTimeout(WAIT);
    const fit = pg.locator('[data-testid="yin_family_fit"]').first();
    if (await fit.count()) fitText = String(await fit.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 80);
  }
}
const out = { hasBar, added, fitText, errs };
out.ok = hasBar && added && !!fitText && errs.length === 0;
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify(out));
await br.close();
process.exit(out.ok ? 0 : (hasBar ? 1 : 3));
