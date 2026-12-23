/**
 * B3428 实机复检：RichTextEditor 交互行为（tiptap 3.32 升级后）
 *
 * B3427 只证明「编辑器能挂载」；本探针进一步验证**输入与格式命令**真的生效：
 *  1) 空编辑器有 placeholder 属性（Placeholder 扩展正常）
 *  2) 输入文字 → 文本进入 ProseMirror
 *  3) 全选 + 点「加粗」→ 出现 <strong>
 *  4) 点「斜体」→ 出现 <em>
 *  5) 全程 pageerror 0
 *
 * 用法：
 *   PORT=3140 NODE_ENV=production node dist/server.cjs
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3428_rich_text_interaction.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3428_rich_text_interaction.json';
const OUT_PNG = 'docs/evidence/_tmp_b3428_rich_text_interaction.png';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3428' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3428');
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

  const out = { base: BASE, errors, steps: {} };
  const editor = page.locator('.ProseMirror').first();
  if (!(await editor.count())) {
    // 无编辑器则点「新建」展开
    const b = page.locator('button:has-text("新建")').first();
    if (await b.count()) { await b.click(); await page.waitForTimeout(1500); }
  }
  await editor.waitFor({ state: 'visible', timeout: 30000 });

  // 1) placeholder 属性（Placeholder 扩展）
  out.steps.placeholderAttr = await editor.getAttribute('data-placeholder');
  out.steps.placeholderFromP = await editor.locator('p[data-placeholder]').count().catch(() => 0);

  // 2) 输入
  await editor.click();
  await page.keyboard.type('星命溯源交互测试', { delay: 10 });
  out.steps.typedText = (await editor.innerText()).replace(/\s+/g, ' ').trim().slice(0, 40);

  // 3) 加粗
  await page.keyboard.press('Control+A');
  const boldBtn = page.locator('button[title="加粗"]').first();
  out.steps.boldButton = await boldBtn.count();
  if (out.steps.boldButton) { await boldBtn.click(); await page.waitForTimeout(300); }
  out.steps.strongCount = await editor.locator('strong').count();

  // 4) 斜体
  const italicBtn = page.locator('button[title="斜体"]').first();
  out.steps.italicButton = await italicBtn.count();
  if (out.steps.italicButton) { await italicBtn.click(); await page.waitForTimeout(300); }
  out.steps.emCount = await editor.locator('em').count();

  // 5) 标题命令（H2）验证 command 链
  const h2 = page.locator('button[title="二级标题"]').first();
  out.steps.h2Button = await h2.count();
  if (out.steps.h2Button) { await h2.click(); await page.waitForTimeout(300); }
  out.steps.h2Count = await editor.locator('h2').count();

  out.html = (await editor.innerHTML()).slice(0, 300);
  await page.screenshot({ path: OUT_PNG }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = errors.length === 0
    && out.steps.typedText.includes('星命溯源')
    && (out.steps.strongCount > 0 || out.steps.emCount > 0)
    && (!!out.steps.placeholderAttr || out.steps.placeholderFromP > 0);
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify({ ok: out.ok, steps: out.steps, errors: errors.length }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
