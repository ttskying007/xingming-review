/** B4382：2D 面板是否真的渲染 DEM 降级说明（metadata.warning） */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const cred = await (await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4382' }) })).json();
const browser = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));
let demMeta = null;
page.on('response', async (r) => {
  if (!/\/api\/fengshui\/yin(\?|$)/.test(r.url())) return;
  try { const j = await r.json(); demMeta = j?.results?.[0]?.details?.dem?.metadata ?? null; } catch {}
});
await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4382');
}, cred.token);
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(1200);
await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.waitForTimeout(400);
await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
// 等结果面板的"提取的高程质量"出现
await page.locator('text=提取的高程质量').first().waitFor({ state: 'visible', timeout: 240000 }).catch(() => {});
await page.waitForTimeout(1500);
const node = page.locator('[data-testid="yin_dem_warning"]').first();
const hasNode = (await node.count()) > 0;
const text = hasNode ? (await node.innerText()).replace(/\s+/g, ' ').slice(0, 160) : '';
const out = { at: new Date().toISOString(), demMeta, hasNode, text, pageErrors };
fs.mkdirSync(path.join('docs', 'evidence'), { recursive: true });
fs.writeFileSync(path.join('docs', 'evidence', '_tmp_b4382_dem_warning.json'), JSON.stringify(out, null, 1), 'utf8');
console.log(JSON.stringify(out));
await browser.close();
process.exit(pageErrors.length ? 1 : 0);
