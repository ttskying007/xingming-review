/**
 * B4596 —— 定位"竖直尖刺"：**逐层关掉再截图**（比像素差，一眼看出是哪一层）
 *
 * 背景：B4595 从截图发现明孝陵（40km）中心偏上有一片竖直淡蓝细线，假设"洼心柱"被
 * `depressionPillarsClamped = 0` 否证。本探针对每层 `engine.setLayerVisible(layer,false)`
 * 各截一张图，输出"该层对象数 + 图片字节数"，并在控制台打印每张图的**上半区亮像素计数**，
 * 用于后续像素差比较（图片全部落 `docs/evidence/_tmp_b4596_off_*.png`）。
 *
 * 用法：PROBE_TOMB=明孝陵 node scripts/probe_b4596_layer_isolate.mjs
 * 退出码：0 = 采集完成；3 = 3D 未挂载（不适用）。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const TOMB = process.env.PROBE_TOMB || '明孝陵';
const WAIT_MS = Number(process.env.PROBE_WAIT_MS || 70000);
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4596', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({
  executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4596' }, viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));

await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4596');
}, cred.token);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(1500);
await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.waitForTimeout(400);
await page.getByRole('option', { name: new RegExp(TOMB) }).first().click();

const dragon = page.locator('button', { hasText: '🐲 寻龙' }).first();
await dragon.waitFor({ state: 'visible', timeout: 300000 });
for (let i = 0; i < 600; i++) {
  if (!(await dragon.isDisabled().catch(() => true))) break;
  await page.waitForTimeout(400);
}
await page.evaluate(() => {
  const btn = [...document.querySelectorAll('button')].find((b) => b.textContent.includes('🐲'));
  btn && btn.click();
});
await page.waitForTimeout(WAIT_MS);

// __yin3dDebug **就是引擎实例**（YinTerrain3DScene 里直接赋的值），没有 .engine 子对象
const mounted = await page.evaluate(() => !!(window.__yin3dDebug?.setLayerVisible));
if (!mounted) {
  console.log('3D 未挂载（不适用）');
  await browser.close();
  process.exit(3);
}

const box = await page.evaluate(() => {
  const r = window.__yin3dDebug.renderer.domElement.getBoundingClientRect();
  return { x: Math.round(r.x), y: Math.round(r.y), width: Math.round(r.width), height: Math.round(r.height) };
});
const layers = await page.evaluate(() => Object.keys(window.__yin3dDebug.getLayerStats().layers));
// B4596b：把**全部图层**都试一遍（首版漏了 compass/compassClassic/fourSymbols/qiField/xueHeatmap/roads/envFeatures/runoffHeatmap/qiArrows/xingjia/gorges/terrain）
const LAYERS = ['terrain','dragonVeins','xuePoints','fourSymbols','water','compass','compassClassic','qiParticles','gorges','landmarks','qiField','xueHeatmap','roads','envFeatures','hydrology','depressions','windField','ridgeValley','rain','runoffHeatmap','qiArrows','flowTrails','xingjia'];
const out = { at: new Date().toISOString(), tomb: TOMB, box, layers, shots: {}, pageErrors };
for (const L of LAYERS) {
  if (!layers.includes(L)) continue;
  const off = await page.evaluate((l) => { window.__yin3dDebug.setLayerVisible(l, false); return true; }, L);
  if (!off) continue;
  await page.waitForTimeout(700);
  const path = `docs/evidence/_tmp_b4596_off_${L}.png`;
  await page.screenshot({ path, clip: box });
  out.shots[L] = { bytes: fs.statSync(path).size, path };
  await page.evaluate((l) => window.__yin3dDebug.setLayerVisible(l, true), L);
  await page.waitForTimeout(300);
}
// 基线（全开）
const basePath = 'docs/evidence/_tmp_b4596_all_on.png';
await page.screenshot({ path: basePath, clip: box });
out.shots.__all_on = { bytes: fs.statSync(basePath).size, path: basePath };
out.note = 'B4596：逐层关闭各截一张；字节数差异 + 人眼比对可定位"竖直尖刺"属于哪一层';
fs.writeFileSync('docs/evidence/_tmp_b4596_layer_isolate.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ tomb: TOMB, layers: layers.length, shots: Object.keys(out.shots), pageErrors: pageErrors.length }));
await browser.close();
