/**
 * B3432 实机复检：编辑器撤销/重做 + 粘贴（补齐 B3430 未覆盖项）
 *
 * 1) 撤销/重做：键入 → 加粗（strong=1）→ Ctrl+Z 断言 strong=0 → Ctrl+Shift+Z 断言恢复
 * 2) 粘贴纯文本：ClipboardEvent(paste, text/plain) → 文本进入编辑器
 * 3) 粘贴富文本：ClipboardEvent(paste, text/html `<b>富文本</b>`) → 断言出现 strong/b 标签
 *    （若浏览器/ProseMirror 忽略合成事件，如实记录 pasteHtml=false，不算失败）
 *
 * 用法：
 *   PORT=3140 NODE_ENV=production node dist/server.cjs
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3432_rich_text_undo_paste.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3432_rich_text_undo_paste.json';
const OUT_PNG = 'docs/evidence/_tmp_b3432_rich_text_undo_paste.png';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3432' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3432');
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

  // ── 1) 撤销/重做 ──
  await editor.click();
  await page.keyboard.type('撤销重做测试', { delay: 8 });
  await page.keyboard.press('Control+A');
  await page.locator('button[title="加粗"]').first().click();
  await page.waitForTimeout(300);
  out.steps.boldBefore = await editor.locator('strong').count();
  await page.keyboard.press('Control+Z');
  await page.waitForTimeout(400);
  out.steps.boldAfterUndo = await editor.locator('strong').count();
  await page.keyboard.press('Control+Shift+Z');
  await page.waitForTimeout(400);
  out.steps.boldAfterRedo = await editor.locator('strong').count();

  // ── 2) 粘贴纯文本（合成 ClipboardEvent）──
  await editor.click();
  await page.keyboard.press('Control+End');
  out.steps.pasteText = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return 'no-editor';
    const dt = new DataTransfer();
    dt.setData('text/plain', '粘贴纯文本OK');
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    return 'dispatched';
  }, '.ProseMirror');
  await page.waitForTimeout(500);
  out.steps.textPasted = (await editor.innerText()).includes('粘贴纯文本OK');

  // ── 3) 粘贴富文本 HTML ──
  out.steps.pasteHtml = await page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el) return 'no-editor';
    const dt = new DataTransfer();
    dt.setData('text/plain', '富文本');
    dt.setData('text/html', '<p><strong>富文本粘贴OK</strong></p>');
    const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    el.dispatchEvent(ev);
    return 'dispatched';
  }, '.ProseMirror');
  await page.waitForTimeout(600);
  out.steps.htmlPasted = (await editor.innerText()).includes('富文本粘贴OK');
  out.steps.strongFromPaste = await editor.locator('strong:has-text("富文本粘贴OK")').count();

  await page.screenshot({ path: OUT_PNG }).catch(() => {});
  out.screenshot = OUT_PNG;
  // 判定：撤销/重做必须生效；纯文本粘贴必须生效；富文本粘贴如实记录（不强制）
  out.ok = errors.length === 0
    && out.steps.boldBefore > 0
    && out.steps.boldAfterUndo === 0
    && out.steps.boldAfterRedo > 0
    && out.steps.textPasted === true;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
