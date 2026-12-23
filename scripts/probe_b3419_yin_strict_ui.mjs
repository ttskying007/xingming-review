/**
 * B3419 实机复检：阴宅「寻龙点穴」主链路在**生产产物**里未被 B3416/B3417 圆约束改动破坏
 *
 * 背景：B3416 在 generateXueCandidates 返回前统一过圆（仅 strict），B3417 修零穴 500 并加
 * noCave 文案。两者都可能影响正常 UI 流程 → 本探针用 Playwright 走真实入口
 * （登录 → 阴宅风水 → 历史名墓秦始皇陵 → 寻龙点穴），断言结果面板出现「寻穴范围」
 * 且最优穴状态为「在范围内 / 范围内无合格穴」之一，且无 pageerror / 分析失败。
 *
 * 用法：
 *   PORT=3140 NODE_ENV=production node dist/server.cjs
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3419_yin_strict_ui.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = process.env.PROBE_OUT || 'docs/evidence/_tmp_b3419_yin_strict_ui.json';
const OUT_PNG = 'docs/evidence/_tmp_b3419_yin_strict_ui.png';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3419' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed: ' + JSON.stringify(j).slice(0, 200));
  return j;
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1680, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3419');
  }, { token: cred.token, user: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  const consoleErrors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  const out = { base: BASE, errors, consoleErrors, steps: [] };
  const step = (s, v) => { out.steps.push({ s, v }); };

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }

  const nav = page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await nav.click();
  await page.waitForTimeout(1500);
  step('nav', '阴宅风水');

  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  await combo.first().waitFor({ state: 'visible', timeout: 30000 });
  await combo.first().click();
  await page.waitForTimeout(400);
  const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
  await opt.waitFor({ state: 'visible', timeout: 15000 });
  await opt.click();
  step('tomb', '秦始皇陵');
  await page.waitForTimeout(1500);

  // 寻龙点穴按钮（只做分析，不切 3D）
  const runBtn = page.locator('button:has-text("寻龙点穴")').first();
  await runBtn.waitFor({ state: 'visible', timeout: 60000 });
  await runBtn.click();
  step('click', '寻龙点穴');

  // 等结果面板出现「寻穴范围」卡（分析完成标志）
  const rangeCard = page.getByText('寻穴范围', { exact: true }).first();
  await rangeCard.waitFor({ state: 'visible', timeout: 180000 });
  step('rangeCard', 'visible');
  await page.waitForTimeout(1200);

  const body = await page.locator('body').innerText();
  out.hasRange = body.includes('寻穴范围');
  out.hasBestPoint = body.includes('最优穴');
  out.inRange = body.includes('在范围内');
  out.noCave = body.includes('范围内无合格穴');
  out.analysisFailed = body.includes('阴宅分析失败') || body.includes('分析失败');
  // 范围面板右侧状态原文（定位「最优穴」邻近文本）
  const m = body.match(/最优穴[\s\S]{0,40}/);
  out.bestPointSnippet = m ? m[0].replace(/\s+/g, ' ') : null;
  out.viewportText = body.slice(0, 300).replace(/\s+/g, ' ');

  await page.screenshot({ path: OUT_PNG, fullPage: false }).catch(() => {});
  out.screenshot = OUT_PNG;
  out.ok = out.hasRange && out.hasBestPoint && (out.inRange || out.noCave) && !out.analysisFailed
    && errors.length === 0;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify({ ok: out.ok, hasRange: out.hasRange, inRange: out.inRange, noCave: out.noCave, bestPointSnippet: out.bestPointSnippet, errors: errors.length, consoleErrors: consoleErrors.slice(0, 3) }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
