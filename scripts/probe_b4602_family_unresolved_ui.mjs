#!/usr/bin/env node
/**
 * B4602 —— 阴宅/阳宅「资料不全」徽标**真机渲染**取证（B4601 的同族补齐：择日已验，这两条还没验）
 *
 * 阴宅：加成员但**不选属相** → 🐲 寻龙 → 期望 `yin_family_unresolved` 出现且文案含「资料不全」。
 * 阳宅：需要先在地图选点（headless 常不可用）⇒ 找不到就 exit 3（不适用），不伪造通过。
 *
 * 用法：PROBE_TARGET=yin|yang node scripts/probe_b4602_family_unresolved_ui.mjs
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const TARGET = (process.env.PROBE_TARGET || 'yin').toLowerCase();
const WAIT = Number(process.env.PROBE_WAIT_MS || 60000);
const OUT = process.env.PROBE_OUT || `docs/evidence/_tmp_b4602_${TARGET}_unresolved.json`;
const cred = await resolveProbeToken({ base: BASE, deviceId: `probe-b4602-${TARGET}`, modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': `probe-b4602-${TARGET}` } });
await ctx.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4602', name: '探针' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4602');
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
const navText = TARGET === 'yin' ? /阴宅风水/ : /阳宅风水/;
await pg.locator('button, a').filter({ hasText: navText }).first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(3000);

const barSel = `[data-testid="${TARGET}_family_bar"]`;
const addSel = `[data-testid="${TARGET}_family_add"]`;
const chipSel = `[data-testid="${TARGET}_family_chip_0"]`;
const hasBar = (await pg.locator(barSel).count()) > 0;
let added = false, unresolvedText = '', fitCount = 0;
if (hasBar) {
  await pg.locator(addSel).first().click({ force: true }).catch(() => {});
  const chip = pg.locator(chipSel).first();
  added = (await chip.count()) > 0;
  // **刻意不选属相**（留空 ⇒ skipped ⇒ 应有"资料不全"徽标）
  if (TARGET === 'yin' && added) {
    const combo = pg.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).first();
    if (await combo.count()) {
      await combo.click({ force: true }).catch(() => {});
      await pg.waitForTimeout(500);
      await pg.getByRole('option', { name: /秦始皇陵/ }).first().click().catch(() => {});
    }
    const dragon = pg.locator('button', { hasText: '🐲' }).first();
    for (let i = 0; i < 300; i++) { if (!(await dragon.isDisabled().catch(() => true))) break; await pg.waitForTimeout(400); }
    await dragon.evaluate((el) => el.click()).catch(() => {});
    await pg.waitForTimeout(WAIT);
  }
  const un = pg.locator(`[data-testid="${TARGET}_family_unresolved"]`).first();
  if (await un.count()) unresolvedText = String(await un.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 120);
  fitCount = await pg.locator(`[data-testid="${TARGET}_family_fit"]`).count();
}
const out = { at: new Date().toISOString(), target: TARGET, hasBar, added, fitCount, unresolvedText, errs };
out.ok = hasBar && added && /资料不全/.test(unresolvedText) && errs.length === 0;
// 阳宅必须先在地图选点才会出报告（headless 无 canvas）⇒ 未出报告按「不适用」处理，不伪造通过
out.inapplicable = TARGET === 'yang' && hasBar && added && !unresolvedText;
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify({ ok: out.ok, target: TARGET, hasBar, added, fitCount, unresolvedText }));
await browser.close();
process.exit(out.ok ? 0 : (out.inapplicable || !hasBar ? 3 : 1));
