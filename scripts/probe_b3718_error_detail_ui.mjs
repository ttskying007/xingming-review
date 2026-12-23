/**
 * B3718 探针：**服务端的 `detail` 真的会显示在界面上**（用路由拦截构造 400，不需要非法输入也能验）
 *
 * 做法：拦截 `/api/analyze*` → 强制回 400 `{error, detail, missingFields}` → 点「排盘开始」→ 读页面文本。
 * 断言：界面出现 `detail` 里的具体原因（"2024 年 2 月只有 29 天"），而不只是通用文案。
 *
 * 注意：只有当分析真的走服务端（`shouldUseRemoteAnalysis()`）时才会发出该请求；
 * 若本地引擎路径生效（无请求），探针会以 exit 3 明确报告"未走服务端"，而不是假装通过。
 */
import { chromium } from 'playwright';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const DETAIL = '2024 年 2 月只有 29 天，收到 30 日';

const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { ...probeHeaders('b5169-probe_b3718_error_detail_ui'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3718' }),
})).json();

const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
let apiHits = 0;
await page.route('**/api/analyze**', async (route) => {
  apiHits += 1;
  await route.fulfill({
    status: 400,
    contentType: 'application/json; charset=utf-8',
    body: JSON.stringify({
      error: '出生时间不合法，请检查后重试（期望格式 YYYY-MM-DD HH:mm）',
      kind: 'bad_request', retryable: false, detail: DETAIL,
    }),
  });
});
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3718');
  } catch { /* 忽略 */ }
}, token);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
for (const sel of ['text=我知道了', 'text=知道了']) {
  const el = page.locator(sel).first();
  if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) { await el.click({ timeout: 2000 }).catch(() => {}); break; }
}
const btn = page.locator('#calculate_btn');
await btn.waitFor({ timeout: 20000 });
await page.evaluate(() => document.querySelector('#calculate_btn')?.click());
await page.waitForTimeout(4000);
const body = await page.locator('body').innerText();
const showedDetail = body.includes(DETAIL);
const showedGeneric = body.includes('出生时间不合法');
const result = { apiHits, showedDetail, showedGeneric };
console.log(JSON.stringify(result));
await browser.close();
if (apiHits === 0) { console.error('⚠ 未观察到 /api/analyze 请求（本地引擎路径），本探针不适用于该配置'); process.exit(3); }
if (!showedDetail) { console.error('❌ 界面未显示服务端 detail'); process.exit(1); }
console.log('✅ 界面显示了服务端的具体原因（detail 不再被丢掉）');
