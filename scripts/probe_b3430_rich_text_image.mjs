/**
 * B3430 实机复检：RichTextEditor 图片插入（此前标记「需人工」的最后一项可自动化）
 *
 * 机制：编辑器的「插入图片」按钮旁有隐藏 `<input type="file" accept="image/*">`，
 * FileReader 读成 dataURL → editor.chain().setImage()。本探针直接 setInputFiles 注入
 * 1×1 PNG，断言编辑器内出现 <img src="data:image/...">。
 *
 * 用法：
 *   PORT=3140 NODE_ENV=production node dist/server.cjs
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3430_rich_text_image.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3430_rich_text_image.json';
const OUT_PNG = 'docs/evidence/_tmp_b3430_rich_text_image.png';
// 1×1 透明 PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3430' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3430');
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
  await editor.click();
  await page.keyboard.type('图片插入测试', { delay: 8 });

  const out = { base: BASE, errors, steps: {} };
  // 先点「插入图片」打开 popover（文件 input 是条件渲染；页面上另有导入 JSON 的 file input，勿误选）
  const imgBtn = page.locator('button[title="插入图片"]').first();
  out.steps.imageBtn = await imgBtn.count();
  if (out.steps.imageBtn) { await imgBtn.click(); await page.waitForTimeout(400); }
  await editor.click();
  const fileInput = page.locator('.rte-content input[type="file"], input[type="file"][accept="image/*"]').first();
  out.steps.fileInputCount = await page.locator('input[type="file"][accept="image/*"]').count();
  await fileInput.setInputFiles({ name: 'probe.png', mimeType: 'image/png', buffer: PNG });
  await page.waitForTimeout(1500);

  out.steps.imgCount = await editor.locator('img').count();
  out.steps.imgSrcPrefix = ((await editor.locator('img').first().getAttribute('src').catch(() => '')) || '').slice(0, 30);
  out.steps.imgVisible = await editor.locator('img').first().isVisible().catch(() => false);
  out.steps.textStillThere = (await editor.innerText()).includes('图片插入测试');
  await page.screenshot({ path: OUT_PNG }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = errors.length === 0 && out.steps.imgCount > 0 && out.steps.imgSrcPrefix.startsWith('data:image');
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
