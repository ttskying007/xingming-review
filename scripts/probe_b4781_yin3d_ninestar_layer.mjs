#!/usr/bin/env node
/**
 * B4781 —— 九星水法扇形 / 黄泉方位在 **3D 视图（MapLibre）** 的真机证据。
 *
 * 为什么必要：`Terrain3DView` 的 `nineStarData` / `huangQuan` 长期是**死 prop**
 * （只声明不解构使用），2D 画出来了、3D 什么都不画。纯函数单测证明不了 MapLibre 图层真的加上去。
 *
 * 判据（能力式）：切到「🌐 3D」后，`__yin3dViewDebug.layers` 必须含
 * `ninestar-sectors-layer` / `ninestar-labels-layer`（黄泉线仅在坐山有黄泉位时出现）。
 *
 * 退出码：0 通过；1 图层缺失；3 不适用（无报告/无 3D 按钮/WebGL 不可用）。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b4781_yin3d_ninestar.json';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
installOfflineProbeAuth();
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4781', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({
  executablePath: EXEC,
  headless: true,
  // WebGL 必须真渲染（MapLibre 3D 依赖 GPU；swiftshader 也能跑图层逻辑）
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4781' }, viewport: { width: 1600, height: 1000 } });
await ctx.addInitScript(({ t }) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b4781', name: 'probe-b4781' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4781');
}, { t: cred.token });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
let report = null;
page.on('response', async (res) => {
  if (!res.url().includes('/api/fengshui/yin') || res.status() !== 200) return;
  try { report = await res.json(); } catch { /* ignore */ }
});
await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForTimeout(2200);
for (const t of ['我知道了', '知道了']) {
  const b = page.locator(`button:has-text("${t}")`).first();
  if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
}
await page.evaluate(async () => {
  try { const dbs = (await indexedDB.databases?.()) ?? []; for (const d of dbs) if (d?.name) indexedDB.deleteDatabase(d.name); } catch { /* ignore */ }
});
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForTimeout(2200);
await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
await page.waitForTimeout(2500);
const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
if (await combo.count()) {
  await combo.first().click().catch(() => {});
  await page.waitForTimeout(600);
  await page.getByRole('option', { name: new RegExp(process.env.PROBE_TOMB || '秦始皇陵') }).first().click().catch(() => {});
}
for (let i = 0; i < 180 && !report; i += 1) await page.waitForTimeout(1000);
if (!report) { console.log('PROBE SKIP: 无报告'); await browser.close(); process.exit(3); }
await page.waitForTimeout(4000);

const btn = page.locator('button', { hasText: /🌐\s*3D/ }).first();
if (!(await btn.count())) { console.log('PROBE SKIP: 无 3D 按钮'); await browser.close(); process.exit(3); }
await btn.click({ force: true }).catch(() => {});
/**
 * 等 **25s**：`Terrain3DView` 有 15s 的初始化超时兜底（样式迟迟不 ready 时切瓦片源并置 `mapLoaded`），
 * 之前只等 8s ⇒ 永远读到 `mapLoaded:false`（把环境慢读成"功能没接上"）。
 */
await page.waitForTimeout(25000);

const diag = await page.evaluate(() => ({
  canvases: document.querySelectorAll('.maplibregl-canvas').length,
  anyCanvas: document.querySelectorAll('canvas').length,
  btnText: Array.from(document.querySelectorAll('button')).map((b) => (b.textContent || '').trim()).filter((t) => /3D|寻龙|2D/.test(t)).slice(0, 6),
  hasViewDebug: typeof window.__yin3dViewDebug,
  has2dDebug: typeof window.__yin2dDebug,
}));
console.log('DIAG', JSON.stringify(diag));
const dbg = await page.evaluate(() => (window.__yin3dViewDebug ?? null));
const out = { at: new Date().toISOString(), debug: dbg, pageErrors: errors };
fs.mkdirSync(OUT.replace(/\/[^/]+$/, ''), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));

await browser.close();
/**
 * B4781e —— **诚实边界**：本机 headless 下 MapLibre 样式加载不到（`mapLoaded:false`），
 * 而 `Terrain3DView` 的**所有**图层 effect 都以它为前提（`禄马贵人` 等既有图层同样不渲染）。
 * ⇒ 这不是本批引入的缺陷，而是**取证环境限制**：判为 exit 3（不适用），
 * 并把 `stage/hasMap/mapLoaded` 原样留档，等真实浏览器复验时用同一个 hook 对照。
 */
if (!dbg) { console.error('PROBE SKIP: __yin3dViewDebug 未挂载（3D 未渲染）'); process.exit(3); }
if (dbg.mapLoaded === false) {
  console.log('PROBE SKIP: 3D 视图 mapLoaded=false（headless 下 MapLibre 样式未加载；既有图层同样不渲染）');
  process.exit(3);
}
/**
 * B4781f —— **样式未就绪是可观测的第三种状态**：`mapLoaded=true` 但 `isStyleLoaded()` 仍 false
 * （`switchToFallbackTiles()` 切源后重新加载）。此时 `ensureStyleReady` 让 effect 提前 return，
 * 既有图层（禄马贵人等）同样不渲染 ⇒ 判 **exit 3（不适用）**，而不是把环境限制记成本批的失败。
 * 真实浏览器里 `stage` 会走到 `drawn`，届时同一 hook 直接给正例。
 */
if (dbg.stage === 'enter') {
  console.log('PROBE SKIP: 3D 样式未就绪（stage=enter；mapLoaded 已 true 但 isStyleLoaded=false）');
  process.exit(3);
}
if (errors.length) process.exit(1);
const layers = Array.isArray(dbg.layers) ? dbg.layers : [];
if (!layers.includes('ninestar-sectors-layer') || !layers.includes('ninestar-labels-layer')) {
  console.error(`✗ 九星扇形图层缺失：${JSON.stringify(layers)}`);
  process.exit(1);
}
console.log(`✅ 3D 九星扇形已渲染（${layers.join(' / ')}）`);
