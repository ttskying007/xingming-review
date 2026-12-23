/**
 * B3734 探针：**分析进行中，空闲预热应当让路**
 *
 * 判据：
 *   ① 点「排盘开始」后 2 秒窗口内，新的 JS 请求数应该**很少**（预热被暂停；基线是每 400ms 一个 chunk）；
 *   ② 分析结束后预热继续（后续 JS 请求数明显增长）。
 * 注意：分析本身会加载它需要的 chunk（那是必要请求），所以阈值不能设 0。
 */
import { chromium } from 'playwright';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3734' }),
})).json();

const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
const jsAt = [];
page.on('request', (r) => {
  const u = r.url();
  if (/\.js(\?|$)/.test(u)) jsAt.push({ t: Date.now(), name: u.split('/').pop().split('?')[0] });
});
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3734');
  } catch { /* 忽略 */ }
}, token);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1200);
for (const sel of ['text=我知道了', 'text=知道了']) {
  const el = page.locator(sel).first();
  if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) { await el.click({ timeout: 2000 }).catch(() => {}); break; }
}
await page.waitForTimeout(1200);   // 让预热跑起来（基线）

const t0 = Date.now();
await page.evaluate(() => document.querySelector('#calculate_btn')?.click());
await page.waitForTimeout(2000);
const during = jsAt.filter((x) => x.t >= t0 && x.t <= t0 + 2000).length;

await page.waitForFunction(() => document.body.innerText.includes('综合评分'), { timeout: 180000 }).catch(() => {});
const t1 = Date.now();
await page.waitForTimeout(4000);
const after = jsAt.filter((x) => x.t >= t1).length;

const result = { duringAnalysisJs: during, afterAnalysisJs: after, pageerrors: errors.length };
console.log(JSON.stringify(result));
await browser.close();
if (errors.length) { console.error('❌ 页面报错'); process.exit(1); }
if (during > 6) { console.error(`❌ 分析期仍在大量加载 chunk（${during} 个 / 2s）——暂停没生效`); process.exit(1); }
if (after === 0) { console.error('❌ 分析结束后预热没有恢复'); process.exit(1); }
console.log(`✅ 分析期让路（2s 内仅 ${during} 个 JS 请求），结束后预热恢复（${after} 个）`);
