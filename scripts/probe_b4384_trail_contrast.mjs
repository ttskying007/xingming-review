/**
 * B4384 —— 用户说"风的粒子**材质**未贴合"：把"能不能看清"变成**可量化的对比度**
 *
 * 手法（都在页面内算，不需要肉眼）：
 *  ① 取卫星底图纹理（引擎 `satTex.image` 或合成画布）的**平均亮度**与 10/90 分位；
 *  ② 取风尾迹的**实际顶点颜色**（`color` attribute）分布：亮度均值/是否接近纯白；
 *  ③ 按 additive 混合（`dst = min(255, dst + src*α)`，α=材质 opacity）估算**叠在底图上的对比度**
 *     `ΔL = |mixed − bg|`；ΔL 太小 ⇒ 用户看到的"就是一条糊在图上、看不出贴合"的光带。
 *
 * 判据：ΔL 中位数 < 8 ⇒ exit 1（看不清），并打印建议方向（降白端/换混合/加不透明度）。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const cred = await (await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4384' }) })).json();
const browser = await chromium.launch({ executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe', headless: true });
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));
await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-b4384');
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
const dragon = page.locator('button', { hasText: '🐲 寻龙' }).first();
await dragon.waitFor({ state: 'visible', timeout: 300000 });
for (let i = 0; i < 600; i++) { if (!(await dragon.isDisabled().catch(() => true))) break; await page.waitForTimeout(400); }
await page.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.includes('🐲')); b && b.click(); });
await page.waitForTimeout(Number(process.env.PROBE_WAIT_MS || 60000));
await page.waitForTimeout(2000);

const res = await page.evaluate(() => {
  const eng = window.__yin3dDebug;
  const out = { bgMean: null, bgP10: null, bgP90: null, trailOpacity: null, trailMeanLum: null, trailNearWhitePct: null, deltaLMedian: null, deltaLP90: null, n: 0 };
  // ① 底图亮度
  const img = eng?.satTex?.image;
  if (img && img.getContext) {
    try {
      const c = img.getContext('2d');
      const { width, height } = img;
      const step = Math.max(1, Math.floor(Math.min(width, height) / 64));
      const hist = [];
      for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) {
        const d = c.getImageData(x, y, 1, 1).data;
        hist.push(0.299 * d[0] + 0.587 * d[1] + 0.114 * d[2]);
      }
      hist.sort((a, b) => a - b);
      out.bgMean = Math.round(hist.reduce((s, v) => s + v, 0) / hist.length);
      out.bgP10 = Math.round(hist[Math.floor(hist.length * 0.1)]);
      out.bgP90 = Math.round(hist[Math.floor(hist.length * 0.9)]);
    } catch { /* 跨域画布读不到像素 */ }
  }
  // ② 风尾迹颜色 + 材质透明度
  let wind = null;
  const layers = eng?.layers;
  if (layers?.get) {
    const g = layers.get('flowTrails');
    g?.traverse?.((o) => {
      if (o?.userData?.type === 'flow_trail_lines' && /wind/i.test(String(o?.userData?.key ?? ''))) wind = o;
    });
    // userData 没带 key 时按颜色属性近似：取第二组（先水后风）
    if (!wind) {
      const arr = [];
      g?.traverse?.((o) => { if (o?.userData?.type === 'flow_trail_lines') arr.push(o); });
      wind = arr.length > 1 ? arr[1] : arr[0] ?? null;
    }
  }
  if (wind) {
    out.trailOpacity = wind.material?.opacity ?? null;
    const col = wind.geometry?.getAttribute?.('color');
    if (col) {
      const lums = [];
      for (let i = 0; i < col.count; i += 2) {
        const r = col.getX(i), g2 = col.getY(i), b = col.getZ(i);
        lums.push(0.299 * r + 0.587 * g2 + 0.114 * b);   // 0..1
      }
      lums.sort((a, b) => a - b);
      out.trailMeanLum = Math.round((lums.reduce((s, v) => s + v, 0) / lums.length) * 255);
      out.trailNearWhitePct = Math.round((lums.filter((v) => v > 0.85).length / lums.length) * 100);
      out.n = lums.length;
      // ③ additive 估算：dst = min(1, bg/255 + lum*α)，对比度 |mixed-bg|*255
      const alpha = Number(out.trailOpacity ?? 0.55);
      const bg = (out.bgMean ?? 128) / 255;
      const dl = lums.map((v) => Math.abs(Math.min(1, bg + v * alpha) - bg) * 255).sort((a, b) => a - b);
      out.deltaLMedian = Math.round(dl[Math.floor(dl.length * 0.5)]);
      out.deltaLP90 = Math.round(dl[Math.floor(dl.length * 0.9)]);
    }
  }
  /**
   * B4384b/B4385：**绕流强度**由引擎自报（`flowTrailWindSteepCells` / `flowTrailWindDeflectDegAvg`，**构建期按网格算一次**）。
   * 为什么不在探针里从场景坐标反算网格行列：第一版就是这么做的，`steepSamples = 0`
   * —— 因为场景单位 = 米 × terrainScale，反算漏了 scale，行列全部越界。**引擎本来就算过 wgt，直接报出来最可靠**。
   */
  try {
    const c = eng?.getLayerStats?.()?.counters ?? {};
    out.windSteepCells = c.flowTrailWindSteepCells ?? null;
    out.windDeflectDegAvg = c.flowTrailWindDeflectDegAvg ?? null;
  } catch { /* ignore */ }
  return out;
});

const ev = { at: new Date().toISOString(), base: BASE, pageErrors, ...res };
fs.mkdirSync(path.join('docs', 'evidence'), { recursive: true });
const outFile = process.env.CONTRAST_EVIDENCE || path.join('docs', 'evidence', '_tmp_b4384_trail_contrast.json');
fs.writeFileSync(outFile, JSON.stringify(ev, null, 1), 'utf8');
console.log(JSON.stringify(ev));
await browser.close();
const bad = pageErrors.length > 0 || res.deltaLMedian == null || res.deltaLMedian < 8;
process.exit(bad ? 1 : 0);
