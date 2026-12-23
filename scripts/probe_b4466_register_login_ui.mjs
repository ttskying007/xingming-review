#!/usr/bin/env node
/**
 * B4466 —— 用户那句话的**完整闭环**：「注册所有信息填完后，无法点击注册并登录」
 *
 * B4464 修的是"按钮不给原因"，B4465 修的是"手机号写法被判非法"。本探针验证**最后一环**：
 * 点击「注册并登录」成功后，界面是否真的**离开登录墙并进入主应用**（`register()` 写 token/user → 门控放行）。
 *
 * 做法（**不创建真实账号**）：
 *  · `POST /api/auth/verify/send` 桩成功（拿验证码输入框）；
 *  · `POST /api/auth/register` 拦截并回 **伪造的成功响应**（token/user/grants），真实服务器不会收到注册请求；
 *  · 填写 → 点击「注册并登录」→ 断言：①出现「注册成功，已自动登录！」；
 *    ②登录墙文字消失（`请先登录账号` 不再出现）且主导航可见；③`localStorage.xmsy_license_user` 已写入；④pageErrors 0。
 * 不适用（exit 3）：找不到注册 Tab。
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const ctx = await browser.newContext({
  extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4466' },
  viewport: { width: 1400, height: 1000 },
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

await page.route('**/api/auth/verify/send', (route) => route.fulfill({
  status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }),
}));
let registerHits = 0;
await page.route('**/api/auth/register', (route) => {
  registerHits += 1;
  return route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({
      token: 'probe-b4466-token',
      user: { userId: 'probe-b4466', name: '探针乙', phone: '13800000000', email: 'probe-b4466@example.com' },
      grants: [],
    }),
  });
});

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
const goLogin = page.locator('button').filter({ hasText: /前往登录/ }).first();
if (await goLogin.count()) await goLogin.click({ force: true }).catch(() => {});
await page.waitForTimeout(1200);
const acctNav = page.locator('button, a').filter({ hasText: /^账户$/ }).first();
if (await acctNav.count()) await acctNav.click({ force: true }).catch(() => {});
await page.waitForTimeout(1200);

const regTab = page.locator('button').filter({ hasText: /^注册$/ }).first();
if (!(await regTab.count())) {
  console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '未找到注册 Tab', errors: errors.length }));
  await browser.close();
  process.exit(3);
}
await regTab.click({ force: true });
await page.waitForTimeout(400);

await page.getByPlaceholder('名字（必填）').fill('探针乙');
// B4465：故意用"带国码+横线"的写法 —— 这条路径必须可用（归一化后仍是 11 位）
await page.getByPlaceholder('手机号（必填）').fill('+86 138-0000-0000');
await page.getByPlaceholder('邮箱（必填）').fill('probe-b4466@example.com');
await page.locator('select').first().selectOption({ label: '小红书' });
await page.locator('input[type="password"]').fill('12345678');
const sendBtn = page.locator('button', { hasText: '发送验证码' }).first();
if (await sendBtn.count()) {
  await sendBtn.click({ force: true }).catch(() => {});
  await page.waitForTimeout(300);
  const code = page.getByPlaceholder('邮箱验证码').first();
  if (await code.count()) await code.fill('123456');
}
const btn = page.locator('button', { hasText: '注册并登录' }).first();
const enabled = !(await btn.isDisabled());
await btn.click({ force: true }).catch(() => {});
await page.waitForTimeout(2500);

const state = await page.evaluate(() => ({
  body: (document.body.innerText || '').replace(/\s+/g, ' '),
  storedUser: (() => { try { return localStorage.getItem('xmsy_license_user'); } catch { return null; } })(),
  storedToken: (() => { try { return localStorage.getItem('xmsy_license_token'); } catch { return null; } })(),
}));
const okMsg = state.body.includes('注册成功，已自动登录');
const wallGone = !state.body.includes('请先登录账号');
const navVisible = /总览|紫微|八字/.test(state.body);
const persisted = !!state.storedUser && !!state.storedToken;
const ok = enabled && registerHits >= 1 && okMsg && wallGone && navVisible && persisted && errors.length === 0;

const out = {
  at: new Date().toISOString(), ok, enabled, registerHits,
  okMsg, wallGone, navVisible, persisted, pageErrors: errors,
  note: '注册请求被拦截并回伪造成功（不创建账号）；本探针只验证"注册成功 → 自动登录 → 离开登录墙"这一环',
};
writeFileSync(`${EVID}/_tmp_b4466_register_login_ui.json`, JSON.stringify(out, null, 1), 'utf8');
console.log(asJson ? JSON.stringify(out) : 'PROBE_SUMMARY ' + JSON.stringify({
  ok, enabled, registerHits, okMsg, wallGone, navVisible, persisted, errors: errors.length,
}));
await browser.close();
process.exit(ok ? 0 : 1);
