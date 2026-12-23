#!/usr/bin/env node
/**
 * B3588 探针：界面「云端历史 → 找回」是否真的只取元数据（`?meta=1`）
 *
 * 背景：线上 `GET /api/history/:id` 为一条 31MB 历史要 **2,021ms**，而「找回」只用 birthData
 * 回填排盘输入。B3588 加了 `?meta=1`，实测隔离实例上 **2,253ms/19.2MB → 24ms/280B**。
 * 本探针验证**界面这一侧**：点「找回」后
 *   1) 出现「已恢复…的排盘输入」提示；
 *   2) 网络证据里只出现 `?meta=1` 请求，**没有**整份报告请求；
 *   3) 排盘输入被真的回填（年月日与记录一致）。
 *
 * 写保护：本动作只回填本地输入、不写服务端；但仍要求指向**隔离实例**（`HISTORY_DATA_FILE` 重定向），
 * 与 B3583 的纪律一致：探针一旦会碰数据，先看地址再动手。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

/**
 * B4941 —— **装离线兜底**（B4469 的口径：`tests/` 引用到的、写死探针账号的脚本都必须装）。
 * 这样 `b4912` 就不必再用"运行时拼接脚本名"去绕 `b4469` 的判据（那是绕，不是修）。
 */
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3192';
const IDENT = process.env.PROBE_IDENT || '13800002700';
const PASS = process.env.PROBE_PASS || 'Probe2757#ok';
const OUT = process.env.PROBE_OUT || path.resolve('docs/evidence/_tmp_b3588_history_meta_ui.json');
const IS_LOCAL = /127\.0\.0\.1|localhost/.test(BASE);
if (!IS_LOCAL && process.env.PROBE_ALLOW_WRITE !== '1') {
  console.error(JSON.stringify({ ok: false, reason: '非本机地址需显式 PROBE_ALLOW_WRITE=1', base: BASE }, null, 2));
  process.exit(2);
}

const result = { ok: false, base: BASE, steps: [], historyCalls: [], errors: [], toast: '', birthFilled: null };

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: IDENT, password: PASS, deviceId: 'probe-b3588-ui' }),
});
const auth = await login.json();
result.loginStatus = login.status;
if (!auth?.token) { result.errors.push('login failed'); console.log(JSON.stringify(result, null, 2)); process.exit(1); }

const browser = await chromium.launch({
  executablePath: process.env.PROBE_CHROME || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1440, height: 900 } });
// 登录态形状必须是 {userId,name}（B3558 教训：写 {id,name} 会静默未登录）
await ctx.addInitScript(([tok, user, dev]) => {
  localStorage.setItem('xmsy_license_token', tok);
  localStorage.setItem('xmsy_license_user', JSON.stringify(user));
  localStorage.setItem('xmsy_license_device', dev);
}, [auth.token, { userId: auth.user?.userId ?? auth.user?.id ?? 'u_mv1yg78j_ip1kp9tu', name: auth.user?.name ?? '探针' }, 'probe-b3588-ui']);

const page = await ctx.newPage();
page.on('pageerror', (e) => result.errors.push(`pageerror: ${String(e).slice(0, 160)}`));
page.on('console', (m) => { if (m.type() === 'error') result.errors.push(`console: ${m.text().slice(0, 160)}`); });
page.on('request', (r) => {
  const u = r.url();
  if (u.includes('/api/history')) result.historyCalls.push({ url: u.replace(BASE, ''), method: r.method() });
});

try {
  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.locator('nav button').first().waitFor({ timeout: 60000 });
  result.steps.push('loaded');

  // 关掉公告弹窗（若在）——遮挡会导致 click 失败
  const closeBtn = page.locator('button', { hasText: /知道了|关闭|我知道了/ }).first();
  if (await closeBtn.count()) { await closeBtn.evaluate((el) => el.click()).catch(() => {}); }

  // 侧栏在弹窗后可能被遮挡：B3453/B3584 教训——用 evaluate 直点，别用 force
  await page.locator('nav button', { hasText: '账户' }).first().evaluate((el) => el.click());
  await page.waitForTimeout(1500);
  result.steps.push('account-open');

  // 云端历史区块里的按钮实际文案是「恢复」（title=回填出生信息并重新分析）
  const restore = page.locator('button', { hasText: '恢复' }).first();
  await restore.waitFor({ timeout: 30000 });
  result.restoreButtons = await page.locator('button', { hasText: '恢复' }).count();
  await restore.evaluate((el) => el.click());
  await page.waitForTimeout(1500);
  result.steps.push('restore-clicked');

  const bodyText = await page.locator('body').innerText();
  const m = bodyText.match(/已恢复「[^」]*」的排盘输入/);
  result.toast = m ? m[0] : '';
  const missing = bodyText.match(/历史记录加载失败|无法恢复|格式异常/);
  if (missing) result.errors.push(`ui-message: ${missing[0]}`);

  // 输入是否真被回填：读 store 落到 localStorage 的出生输入
  // 回填是否真的落到输入：读页面上的生辰显示（恢复的那条是 1996-06-22 12:00）
  const shown = await page.locator('body').innerText();
  result.birthFilled = /1996[-/]06[-/]22/.test(shown) ? '1996-06-22 出现在页面' : null;

  // "整份报告请求" = /api/history/<id>（不带 meta=1）；列表和归档列表不算
  const fullCalls = result.historyCalls.filter((c) => /^\/api\/history\/[^/?]+$/.test(c.url) && !c.url.includes('/archived'));
  const metaCalls = result.historyCalls.filter((c) => c.url.includes('meta=1'));
  result.summary = { metaCalls: metaCalls.length, fullReportCalls: fullCalls.length };

  await page.screenshot({ path: OUT.replace(/\.json$/, '.png'), fullPage: false }).catch(() => {});
  result.ok = !!result.toast && metaCalls.length > 0 && fullCalls.length === 0
    && !!result.birthFilled && result.errors.length === 0;
} catch (e) {
  result.errors.push(`fatal: ${String(e).slice(0, 300)}`);
} finally {
  await ctx.close();
  await browser.close();
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(result, null, 2), 'utf8');
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
