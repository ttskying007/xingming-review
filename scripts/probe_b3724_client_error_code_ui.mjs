/**
 * B3724 探针：**本地引擎抛错时，界面给"能行动的话 + 错误码"，不给异常原文**
 *
 * 做法：在页面里把 `requestAnimationFrame` 之前的引擎入口弄坏不现实 →
 * 改为拦截 `/api/telemetry/client-error` 之外的路径：直接让页面上下文的
 * `Date.prototype.getTime` 抛错？也会影响别处。
 *
 * 实用做法：用**非法输入触发引擎异常**（1857 年前）——
 * 但前端 guard 会先拦住（B3716）。所以这里换个思路：
 * 直接调用页面里的 hook 不可行，改为**验证界面文案规则**：
 * 拦截 `/api/telemetry/client-error`，并强制前端进入失败分支（通过 page.route 让 analyze 失败）——
 * 仅当走服务端时有效；本机走本地引擎 → 探针会以 exit 3 明确"不适用"。
 */
import { chromium } from 'playwright';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { ...probeHeaders('b5169-probe_b3724_client_error_cod'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3724' }),
})).json();

const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
let apiHits = 0;
await page.route('**/api/analyze**', async (route) => {
  apiHits += 1;
  await route.fulfill({ status: 500, contentType: 'application/json; charset=utf-8',
    body: JSON.stringify({ error: 'x', kind: 'internal', retryable: true, traceId: 'Etest01' }) });
});
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3724');
  } catch { /* 忽略 */ }
}, token);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
for (const sel of ['text=我知道了', 'text=知道了']) {
  const el = page.locator(sel).first();
  if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) { await el.click({ timeout: 2000 }).catch(() => {}); break; }
}
await page.evaluate(() => document.querySelector('#calculate_btn')?.click());
await page.waitForTimeout(8000);
const body = await page.locator('body').innerText();
const result = { apiHits, hasCode: /错误码\s*Etest01|错误码\s*[0-9A-Z]{6}/.test(body), hasRaw: /Cannot read|Invalid time value|boom/.test(body) };
console.log(JSON.stringify(result));
await browser.close();
if (apiHits === 0) { console.error('⚠ 本部署走浏览器内引擎，本探针不适用（用例见 b3724 锁）'); process.exit(3); }
if (!result.hasCode || result.hasRaw) { console.error('❌ 界面未给出错误码或泄露了异常原文'); process.exit(1); }
console.log('✅ 界面给出错误码且未泄露异常原文');
