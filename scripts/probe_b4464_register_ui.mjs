#!/usr/bin/env node
/**
 * B4464 —— 注册按钮"填完也点不动、还不告诉你为什么" 的**真机取证**
 *
 * 由来（用户反馈 2026-11-16）：注册所有信息填完后无法点击「注册并登录」。
 * 旧实现把"为什么不能提交"全写在 `onClick` 里，而按钮 `disabled` 时 `onClick` 永不执行。
 *
 * 做法（**不创建真实账号**）：打开注册页 → 逐项填写 → 读「还差：…」提示与按钮 `disabled` 状态；
 * `POST /api/auth/verify/send` 被拦截桩成功（只为拿到验证码输入框的可用状态，不发真实验证码），
 * 最后断言"全部填完 ⇒ 提示消失 + 按钮可点"，**但不点击提交**。
 *
 * 判据：
 *  ① 全空：提示出现在 `[data-testid="register_blockers"]`，按钮 disabled；
 *  ② 只缺密码长度：提示点名"密码至少 8 位（当前 N 位）"；
 *  ③ 全部填完（含邮箱验证码）：提示节点消失、按钮 `disabled === false`；
 *  ④ 页面错误 0。
 * 不适用（exit 3）：注册页未渲染（可能被门控挡住）或未找到注册 Tab。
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
  extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4464' },
  viewport: { width: 1400, height: 1000 },
});
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

// 只桩"发送验证码"，且**绝不放行注册请求**（防止造出真实账号）
await page.route('**/api/auth/verify/send', (route) => route.fulfill({
  status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true }),
}));
let registerPosts = 0;
await page.route('**/api/auth/register', (route) => { registerPosts += 1; return route.abort(); });

await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2000);
for (const t of ['我知道了', '知道了', '关闭']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
/**
 * 注册表单在**账户页**里（首页只是门控提示 + 「前往登录 / 注册」按钮）。
 * 直接点导航「账户」比点门控按钮更稳（门控按钮文案会随状态变）。
 */
const goLogin = page.locator('button').filter({ hasText: /前往登录/ }).first();
if (await goLogin.count()) await goLogin.click({ force: true }).catch(() => {});
await page.waitForTimeout(1200);
const acctNav = page.locator('button, a').filter({ hasText: /^账户$/ }).first();
if (await acctNav.count()) await acctNav.click({ force: true }).catch(() => {});
await page.waitForTimeout(1500);
const regTab = page.locator('button').filter({ hasText: /^注册$/ }).first();
if (!(await regTab.count())) {
  console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '未找到注册 Tab', errors: errors.length }));
  await browser.close();
  process.exit(3);
}
await regTab.click({ force: true });
await page.waitForTimeout(500);

const blockersText = async () => {
  const n = page.locator('[data-testid="register_blockers"]');
  return (await n.count()) ? (await n.first().innerText()).replace(/\s+/g, ' ').trim() : null;
};
const btnDisabled = async () => page.locator('button', { hasText: '注册并登录' }).first().isDisabled();

const steps = [];
steps.push({ step: 'empty', hint: await blockersText(), disabled: await btnDisabled() });

await page.getByPlaceholder('名字（必填）').fill('探针乙');
await page.getByPlaceholder('手机号（必填）').fill('13900000000');
await page.getByPlaceholder('邮箱（必填）').fill('probe-b4464@example.com');
await page.locator('select').first().selectOption({ label: '小红书' });
await page.locator('input[type="password"]').fill('123456');
await page.waitForTimeout(300);
steps.push({ step: 'password-6', hint: await blockersText(), disabled: await btnDisabled(), pwdHint: await page.locator('[data-testid="register_password_hint"]').count() });

await page.locator('input[type="password"]').fill('12345678');
await page.waitForTimeout(200);
steps.push({ step: 'password-8', hint: await blockersText(), disabled: await btnDisabled() });

// 邮箱验证码（生产 `register.required.email=true`）：发送按钮桩成功
const sendBtn = page.locator('button', { hasText: '发送验证码' }).first();
const hasVerify = await sendBtn.count();
if (hasVerify) {
  await sendBtn.click({ force: true }).catch(() => {});
  await page.waitForTimeout(400);
  const codeInput = page.getByPlaceholder('邮箱验证码').first();
  if (await codeInput.count()) await codeInput.fill('123456');
  await page.waitForTimeout(200);
}
steps.push({ step: 'email-code', hasVerify, hint: await blockersText(), disabled: await btnDisabled() });

const last = steps[steps.length - 1];
const ok = steps[0].hint !== null && steps[0].disabled === true
  && (steps[1].hint ?? '').includes('密码至少 8 位（当前 6 位）')
  && steps[1].pwdHint === 1
  && last.hint === null && last.disabled === false
  && errors.length === 0 && registerPosts === 0;

const out = {
  at: new Date().toISOString(),
  ok,
  applicable: true,
  steps,
  registerPostsBlocked: registerPosts,
  pageErrors: errors,
  note: '注册请求被拦截（不创建真实账号）；verify/send 被桩成功',
};
writeFileSync(`${EVID}/_tmp_b4464_register_ui.json`, JSON.stringify(out, null, 1), 'utf8');
console.log(asJson ? JSON.stringify(out) : 'PROBE_SUMMARY ' + JSON.stringify({
  ok, empty: steps[0], pwd6: steps[1], final: last, errors: errors.length,
}));
await browser.close();
process.exit(ok ? 0 : 1);
