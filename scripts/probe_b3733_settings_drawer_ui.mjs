/**
 * B3733 探针：SettingsDrawer 改成"只在打开时渲染"后，**点「设置」仍能打开**
 * 判据：出现抽屉内容（含"清除缓存"或"版本配置"等字样），0 pageerror。
 */
import { chromium } from 'playwright';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3733' }),
})).json();
const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3733');
  } catch { /* 忽略 */ }
}, token);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
for (const sel of ['text=我知道了', 'text=知道了']) {
  const el = page.locator(sel).first();
  if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) { await el.click({ timeout: 2000 }).catch(() => {}); break; }
}
// 页面上有移动/桌面两套按钮，`.first()` 可能命中隐藏的那个 → 只点**可见**的第一个
const clicked = await page.evaluate(() => {
  // 桌面端这个按钮只有图标 + `title="设置"`（textContent 为空）——按 text/title/aria-label 三者一起匹配
  const label = (b) => ((b.textContent || '').trim() || b.getAttribute('title') || b.getAttribute('aria-label') || '').trim();
  const btn = [...document.querySelectorAll('button')]
    .find((b) => /^设置$/.test(label(b)) && b.getBoundingClientRect().width > 0);
  if (!btn) return false;
  btn.click();
  return true;
});
if (!clicked) { console.error('❌ 找不到可见的「设置」按钮'); await browser.close(); process.exit(1); }
await page.waitForTimeout(2500);   // 等 lazy chunk
const body = await page.locator('body').innerText();
const opened = /清除缓存|版本配置|导出|数据管理/.test(body);
console.log(JSON.stringify({ opened, pageerrors: errors.length }));
await browser.close();
if (!opened || errors.length) { console.error('❌ 设置抽屉未正常打开或有报错'); process.exit(1); }
console.log('✅ 设置抽屉按需加载并可正常打开');
