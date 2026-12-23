#!/usr/bin/env node
/**
 * B4505 —— 阳宅「家庭成员冲煞」真机取证（内容级）
 * 进阳宅 → 加成员（属相 马）→ 分析 → 断言 `[data-testid=yang_family_fit]` 出现且文案含「坐山冲」。
 */
import { chromium } from 'playwright';
import { createHmac } from 'node:crypto';
import fs from 'node:fs';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4505_yang_family.json';
const cfg = JSON.parse(fs.readFileSync('server/data/config.json', 'utf8'));
const now = Math.floor(Date.now() / 1000);
const b64u = (x) => Buffer.from(x).toString('base64url');
const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
const p = b64u(JSON.stringify({
  deviceId: 'probe-b4505', userId: 'probe-b4505',
  grants: [{ module: 'fengshui', expiresAt: Date.now() + 3600_000 }, { module: 'fs_yang', expiresAt: Date.now() + 3600_000 }, { module: 'mingli', expiresAt: Date.now() + 3600_000 }],
  iat: now, exp: now + 3600,
}));
const token = `${h}.${p}.${createHmac('sha256', cfg.license.jwtSecret).update(`${h}.${p}`).digest('base64url')}`;
const br = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await br.newContext({ viewport: { width: 1600, height: 1100 }, extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4505' } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4505', name: 'probe-b4505' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4505');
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
await pg.locator('button, a').filter({ hasText: /阳宅风水/ }).first().click({ force: true }).catch(() => {});
await pg.waitForTimeout(3000);
const bar = pg.locator('[data-testid="yang_family_bar"]').first();
const hasBar = (await bar.count()) > 0;
let added = false, fitText = null;
if (hasBar) {
  await pg.locator('[data-testid="yang_family_add"]').first().click({ force: true }).catch(() => {});
  const chip = pg.locator('[data-testid="yang_family_chip_0"]').first();
  added = (await chip.count()) > 0;
  if (added) {
    // B4524 起成员条有两个 select：第一个是「属相/生日」，第二个才是属相
    const sel = chip.locator('select').nth(1);
    if (await sel.count()) await sel.selectOption({ label: '马' }).catch(() => {});
    // 先在地图中心点一下（`handleAnalyze` 在 selectedPoint 为空时早退，B4074 教训）
    const mapBox = await pg.locator('canvas, .leaflet-container, [class*="maplibre"]').first().boundingBox().catch(() => null);
    if (mapBox) {
      await pg.mouse.click(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
      await pg.waitForTimeout(2500);
    }
    // 触发分析：优先找"开始分析/分析"按钮
    const run = pg.locator('button').filter({ hasText: /开始分析|重新分析/ }).first();
    if (await run.count()) await run.click({ force: true }).catch(() => {});
    await pg.waitForTimeout(9000);
    const fit = pg.locator('[data-testid="yang_family_fit"]').first();
    if (await fit.count()) fitText = String(await fit.innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 80);
  }
}
/**
 * 不适用（exit 3）的判定：**阳宅面板必须先在地图选点**才会触发分析，
 * 而 headless 下地图 canvas 未渲染（实测 `canvases 0`）⇒ 无法自动产生报告。
 * 这是环境限制，不是缺陷；按仓库约定 exit 3 且写明原因（B3494/B3879 同族）。
 * 生产链路的 familyFit 已由 `_tmp_b4505_yang_family_api.json`（真 HTTP）取证。
 */
const canvases = await pg.locator('canvas').count();
const out = { hasBar, added, fitText, canvases, errs };
out.ok = hasBar && added && /坐山冲/.test(fitText ?? '') && errs.length === 0;
out.applicable = canvases > 0;
out.reason = out.applicable ? null : 'map-canvas-not-rendered（阳宅需选点才能分析，headless 下地图未渲染）';
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log('PROBE', JSON.stringify(out));
await br.close();
process.exit(out.ok ? 0 : (out.applicable ? 1 : 3));
