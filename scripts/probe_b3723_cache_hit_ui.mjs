/**
 * B3723 探针：**客户端报告缓存改上限后，重复分析仍然命中**（B3720 的回归验证）
 *
 * 方法（第一版做错过，记下来）：不能在同一页面连点两次——`综合评分` 第一次出现后就一直在，
 * `waitForFunction` 第二次会**立刻返回**，测出来的是"上一次的残留"，既可能假快也可能假慢。
 *
 * 正确做法：**每次点击前先 reload**（IndexedDB 里的缓存跨刷新保留），
 * 于是 run1 = 冷算、run2 = 应命中缓存；用相对判据（第二次 ≤ 第一次的一半）。
 */
import { chromium } from 'playwright';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const BROWSER = process.env.PROBE_BROWSER || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3723' }),
})).json();

const browser = await chromium.launch({ executablePath: BROWSER });
const page = await browser.newPage();
await page.addInitScript((t) => {
  try {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
    localStorage.setItem('xmsy_license_device', 'probe-b3723');
  } catch { /* 忽略 */ }
}, token);

async function bootstrap() {
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.reload({ waitUntil: 'networkidle' });   // build-id 变更会整页重载一次，等它过去
  await page.waitForTimeout(1200);
  for (const sel of ['text=我知道了', 'text=知道了']) {
    const el = page.locator(sel).first();
    if (await el.count().catch(() => 0) && await el.isVisible().catch(() => false)) { await el.click({ timeout: 2000 }).catch(() => {}); break; }
  }
}

async function runOnce(tag) {
  await bootstrap();                                   // 每轮从干净页面开始
  const hadReport = await page.evaluate(() => document.body.innerText.includes('综合评分'));
  const t0 = Date.now();
  await page.evaluate(() => document.querySelector('#calculate_btn')?.click());
  await page.waitForFunction(() => document.body.innerText.includes('综合评分'), { timeout: 180000 });
  return { tag, ms: Date.now() - t0, hadReportBeforeClick: hadReport };
}

const first = await runOnce('cold');
const second = await runOnce('warm');
const result = { first, second, speedup: +(first.ms / Math.max(second.ms, 1)).toFixed(2) };
console.log(JSON.stringify(result));
await browser.close();
if (first.hadReportBeforeClick || second.hadReportBeforeClick) {
  console.error('❌ 点击前页面已有报告（reload 未清干净），本次测量无效');
  process.exit(3);
}
if (!(second.ms * 2 <= first.ms)) {
  console.error('❌ 第二次分析没有明显变快，缓存可能失效');
  process.exit(1);
}
console.log('✅ 重复分析命中缓存（第二次显著更快）');
