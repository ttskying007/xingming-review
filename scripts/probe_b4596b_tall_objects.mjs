/**
 * B4596b —— 用**几何包围盒**找"竖直尖刺"，不靠截图比对（截图会被动画帧/相机抖动画花）
 *
 * 做法：遍历 `__yin3dDebug.layers` 每层每个对象，算世界包围盒高度，按高度降序取 Top 12，
 * 并给出 `type` / 层名 / 高度 / 地形宽的比值。**高于地形宽 8% 的竖直对象**都值得怀疑。
 *
 * 用法：PROBE_TOMB=明孝陵 node scripts/probe_b4596b_tall_objects.mjs
 * 退出码：0 采集完成；3 3D 未挂载。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const TOMB = process.env.PROBE_TOMB || '明孝陵';
const WAIT_MS = Number(process.env.PROBE_WAIT_MS || 70000);
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b4596b', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({
  executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4596b' }, viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));
await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4596b');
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

const res = await page.evaluate(() => {
  const engine = window.__yin3dDebug;
  if (!engine?.layers?.get) return null;
  const stats = engine.getLayerStats?.();
  const terrainWidth = engine.terrainWidth ?? 0;
  const rows = [];
  for (const [layerName, group] of engine.layers) {
    group.traverse((o) => {
      if (!o?.isMesh && !o?.isLine && !o?.isSprite && !o?.isPoints) return;
      try {
        o.updateMatrixWorld(true);
        const box = new (o.constructor.prototype.isInstancedMesh ? Object : Object)();
        // 用 three 的 Box3（从全局拿不到，用几何包围盒近似：取 geometry.boundingBox 乘缩放）
        const g = o.geometry;
        if (!g) return;
        if (!g.boundingBox) g.computeBoundingBox();
        const bb = g.boundingBox;
        if (!bb) return;
        const sy = (o.matrixWorld.elements[5] ?? 1);
        const hLocal = bb.max.y - bb.min.y;
        // InstancedMesh 的高度看实例矩阵的 y 缩放（柱类对象）
        let h = Math.abs(hLocal * sy);
        if (o.isInstancedMesh && o.instanceMatrix) {
          let maxY = 0;
          const arr = o.instanceMatrix.array;
          for (let i = 0; i < arr.length; i += 16) maxY = Math.max(maxY, Math.abs(arr[i + 5]));
          h = Math.abs(hLocal * maxY);
        }
        // 尖刺 = **又高又细**：高度 / 水平最大跨度（大而扁的 batch 不算）
        const ex = Math.abs((bb.max.x - bb.min.x) * (o.matrixWorld.elements[0] ?? 1));
        const ez = Math.abs((bb.max.z - bb.min.z) * (o.matrixWorld.elements[10] ?? 1));
        const foot = Math.max(ex, ez, 0.001);
        const ratio = terrainWidth > 0 ? h / terrainWidth : 0;
        const slender = h / foot;
        if (ratio >= 0.02 && slender >= 4) {
          rows.push({
            layer: layerName,
            type: o.userData?.type ?? o.type ?? 'unknown',
            h: Math.round(h * 10) / 10,
            ratio: Math.round(ratio * 1000) / 1000,
            slender: Math.round(slender * 10) / 10,
            instanced: !!o.isInstancedMesh,
            count: o.count ?? null,
          });
        }
      } catch { /* 单个对象算不出来就跳过 */ }
    });
  }
  rows.sort((a, b) => b.slender - a.slender);
  return { terrainWidth, total: rows.length, top: rows.slice(0, 20), stats };
});

if (!res) {
  console.log('3D 未挂载（不适用）');
  await browser.close();
  process.exit(3);
}
const out = { at: new Date().toISOString(), tomb: TOMB, layerCount: res.stats?.layers ? Object.keys(res.stats.layers).length : 0, terrainWidth: res.terrainWidth, suspects: res.total, top: res.top, pageErrors };
fs.writeFileSync('docs/evidence/_tmp_b4596b_tall_objects.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ tomb: TOMB, suspects: res.total, top: res.top.slice(0, 6).map((r) => `${r.layer}/${r.type} ratio=${r.ratio}`) }));
await browser.close();
