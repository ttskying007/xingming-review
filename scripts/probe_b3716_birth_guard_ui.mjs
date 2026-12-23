/**
 * B3716 探针：清空"出生时间"后点「开始分析」→ 用户应看到**面向用户的提示**（"请选择出生时间"），
 * 而不是服务端的技术文案（"期望格式 YYYY-MM-DD HH:mm"）。
 *
 * 用法：PROBE_BASE=http://127.0.0.1:3000 node scripts/probe_b3716_birth_guard_ui.mjs
 * 退出码：0 = 提示正确；1 = 没出现 / 出现技术文案 / 页面报错
 */
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b3716_guard.png';

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3716' }),
});
const { token } = await login.json();

const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

// 登录态必须在**任何应用脚本之前**写入 —— 首次 goto 后再写会被 store 初始化覆盖（实测会显示"请先登录账号"）
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    // 门控判据是 `user.userId && user.name`（licenseStore.readStoredUser），不是 token
    localStorage.setItem('xmsy_license_user', JSON.stringify({
      userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user',
    }));
    localStorage.setItem('xmsy_license_device', 'probe-b3716');
  } catch { /* 忽略 */ }
}, token);
await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);

// 关公告（有就关）
for (const sel of ['text=我知道了', 'text=知道了', 'text=关闭']) {
  const el = page.locator(sel).first();
  if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) {
    await el.click({ timeout: 2000 }).catch(() => {});
    break;
  }
}

// 出生输入框可能在不同面板：先尝试主面板，找不到就点"开始分析"入口进入分析页
const timeInput = page.locator('#birth_time_input');
const deadline = Date.now() + 30000;
let found = false;
while (Date.now() < deadline) {
  if (await timeInput.count().catch(() => 0)) { found = true; break; }
  const entry = page.locator('text=开始分析').first();
  if (await entry.count().catch(() => 0)) await entry.click({ timeout: 2000 }).catch(() => {});
  await page.waitForTimeout(600);
}
if (!found) {
  console.error('❌ 找不到 #birth_time_input（面板结构变了？）');
  await browser.close();
  process.exit(1);
}

// 清空时间（用 Playwright fill，React 受控组件才会更新 state）
await timeInput.fill('');
await page.waitForTimeout(200);
// 排盘按钮是 `#calculate_btn`（文案「排盘开始：星体宿度定位」——不是"开始分析"）
await page.click('#calculate_btn');
await page.waitForTimeout(2000);

const body = await page.locator('body').innerText();
const guardShown = /请选择出生时间/.test(body);
const techShown = /期望格式/.test(body);
const fatalShown = /致命中断/.test(body);   // 入参提示不该挂在"致命中断"横幅上
const result = { guardShown, techShown, fatalShown, pageerrors: errors.length, errors: errors.slice(0, 3) };
try { fs.mkdirSync('docs/evidence', { recursive: true }); await page.screenshot({ path: OUT }); } catch { /* 证据可选 */ }
await browser.close();
console.log(JSON.stringify(result));
if (!guardShown || techShown || fatalShown || errors.length) {
  console.error('❌ 提交前提示未生效或出现技术文案');
  process.exit(1);
}
console.log('✅ 清空时间后显示"请选择出生时间"，未出现服务端技术文案');
