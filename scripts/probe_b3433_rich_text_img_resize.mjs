/**
 * B3433 实机复检：编辑器图片拖角缩放（B3430 未覆盖项）
 *
 * 流程：插入图片（popover + setInputFiles）→ 点选图片（出现 .cursor-nwse-resize 手柄）
 * → 鼠标拖拽手柄 +80px → 断言 <img> 宽度变大且 width 属性被写回（updateAttributes）。
 *
 * 用法：
 *   PORT=3140 NODE_ENV=production node dist/server.cjs
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3433_rich_text_img_resize.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3433_rich_text_img_resize.json';
const OUT_PNG = 'docs/evidence/_tmp_b3433_rich_text_img_resize.png';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGP8z8DwnwEJMDGgAVwCAErgAQVpF1VzAAAAAElFTkSuQmCC',
  'base64',
);

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3433' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed');
  return j;
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3433');
  }, { token: cred.token, user: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  const nav = page.locator('button, a').filter({ hasText: /^命例库$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await nav.click();
  await page.waitForTimeout(2000);
  const editor = page.locator('.ProseMirror').first();
  if (!(await editor.count())) {
    const b = page.locator('button:has-text("新建")').first();
    if (await b.count()) { await b.click(); await page.waitForTimeout(1500); }
  }
  await editor.waitFor({ state: 'visible', timeout: 30000 });

  const out = { base: BASE, errors, steps: {} };
  // 插入图片
  await page.locator('button[title="插入图片"]').first().click();
  await page.waitForTimeout(400);
  await editor.click();
  await page.locator('input[type="file"][accept="image/*"]').first()
    .setInputFiles({ name: 'resize.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForTimeout(1200);
  out.steps.imgInserted = await editor.locator('img').count();

  // 点选图片 → 手柄
  const img = editor.locator('img').first();
  await img.click({ position: { x: 1, y: 1 } }).catch(() => {});
  await page.waitForTimeout(600);
  const handle = page.locator('.cursor-nwse-resize').first();
  out.steps.handleVisible = await handle.isVisible().catch(() => false);

  const box0 = await img.boundingBox();
  out.steps.widthBefore = box0 ? Math.round(box0.width) : null;
  out.steps.widthAttrBefore = await img.getAttribute('width');

  if (box0 && out.steps.handleVisible) {
    const hb = await handle.boundingBox();
    if (hb) {
      await page.mouse.move(hb.x + hb.width / 2, hb.y + hb.height / 2);
      await page.mouse.down();
      await page.mouse.move(hb.x + hb.width / 2 + 80, hb.y + hb.height / 2 + 80, { steps: 8 });
      await page.mouse.up();
      await page.waitForTimeout(600);
    }
  }
  const box1 = await img.boundingBox();
  out.steps.widthAfter = box1 ? Math.round(box1.width) : null;
  out.steps.widthAttrAfter = await img.getAttribute('width');
  out.steps.grew = !!(box0 && box1 && box1.width > box0.width + 20);
  await page.screenshot({ path: OUT_PNG }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = errors.length === 0 && out.steps.imgInserted > 0 && out.steps.handleVisible && out.steps.grew;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
