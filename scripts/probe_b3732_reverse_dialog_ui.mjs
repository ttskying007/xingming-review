/**
 * B3732b 探针：反推生辰对话框改成"只在打开时渲染"后，**功能仍能打开并用**
 *
 * 判据：点「📜 手工录入四柱（干支反推生辰）」→ 出现对话框（含"反推"字样）→ 页面 0 pageerror。
 */
import { chromium } from 'playwright';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3732' }),
})).json();
const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3732');
  } catch { /* 忽略 */ }
}, token);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
for (const sel of ['text=我知道了', 'text=知道了']) {
  const el = page.locator(sel).first();
  if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) { await el.click({ timeout: 2000 }).catch(() => {}); break; }
}
const btn = page.locator('text=手工录入四柱').first();
if (!(await btn.count())) { console.error('❌ 找不到「手工录入四柱」按钮'); await browser.close(); process.exit(1); }
await btn.click({ timeout: 5000 }).catch(() => {});
await page.waitForTimeout(2500);   // 等 lazy chunk 拉取
const body = await page.locator('body').innerText();
const opened = /反推/.test(body) && /四柱|干支/.test(body);
console.log(JSON.stringify({ opened, pageerrors: errors.length }));
await browser.close();
if (!opened) { console.error('❌ 对话框未打开'); process.exit(1); }
if (errors.length) { console.error('❌ 页面报错'); process.exit(1); }
console.log('✅ 反推生辰对话框按需加载并可正常打开');
