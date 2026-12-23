/**
 * B3427 实机复检：tiptap 3.32 升级后 RichTextEditor 在真实面板里可挂载
 *
 * 背景：B3426 升了 @tiptap/* 3.29.2 → 3.32.0（--legacy-peer-deps），只做了「面板渲染不报错」级验证，
 * 未证明编辑器实例真的挂载。本探针打开「命例库」（RichTextEditor 消费方之一），
 * 断言存在 contenteditable（ProseMirror 根节点）且无 pageerror。
 *
 * 用法：
 *   PORT=3140 NODE_ENV=production node dist/server.cjs
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3427_rich_text_editor.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3427_rich_text_editor.json';
const OUT_PNG = 'docs/evidence/_tmp_b3427_rich_text_editor.png';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3427' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed: ' + JSON.stringify(j).slice(0, 200));
  return j;
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3427');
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
  await page.waitForTimeout(2500);

  const out = { base: BASE, errors, panel: '命例库' };
  // 编辑器可能需先「新建/编辑」才展开——先尝试直接检测，再尝试点击新建类按钮
  const detect = async () => page.locator('[contenteditable="true"], .ProseMirror').count();
  out.initial = await detect();
  if (out.initial === 0) {
    for (const label of ['新建命例', '新建', '编辑笔记', '新增']) {
      const b = page.locator(`button:has-text("${label}")`).first();
      if (await b.count() && await b.isVisible().catch(() => false)) {
        await b.click().catch(() => {});
        await page.waitForTimeout(1500);
        out.clicked = label;
        break;
      }
    }
    out.afterClick = await detect();
  }
  out.editorCount = out.initial || out.afterClick || 0;
  out.proseMirrorVisible = await page.locator('.ProseMirror').first().isVisible().catch(() => false);
  out.bodyHasEditorLibError = (await page.locator('body').innerText()).includes('tiptap');
  await page.screenshot({ path: OUT_PNG }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = errors.length === 0 && out.editorCount > 0;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
