/**
 * 阴宅 3D 帧率/绘制调用探针（用户反馈"3D 很慢"的量化口径）
 *
 * 为什么需要：加载慢（网络/贴图）与**渲染慢（draw call）**是两件事，
 * 之前只测过前者。实测（B3746 前）一帧 **1,278 draw call / 13.6 fps**，
 * 三角形只有 57 万 —— 瓶颈是调用次数不是几何量。
 *
 * 口径（重要）：
 * - **必须用同一个 headless 配置前后对比**：加 `--use-angle=swiftshader` 会强制软件渲染，
 *   FPS 直接掉到 1 左右（同一份代码，两次测量差 50×），完全不可比。
 * - 首个窗口通常还在沉降（解码/GC），**取第二次窗口**作为结论。
 *
 * 用法：node scripts/probe_yin3d_fps.mjs [--tomb 秦始皇陵]
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const TOMB = process.env.PROBE_TOMB || '秦始皇陵';
const WINDOWS = Number(process.env.PROBE_WINDOWS || 3);
mkdirSync('docs/evidence', { recursive: true });

const cred = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-fps' }),
})).json();

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-fps');
}, cred.token);
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(800);
await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.getByRole('option', { name: new RegExp(TOMB) }).first().click();
const dragon = page.locator('button', { hasText: '🐲 寻龙' }).first();
await dragon.waitFor({ state: 'visible', timeout: 180000 });
for (let i = 0; i < 240; i++) {
  if (!(await dragon.isDisabled().catch(() => true))) break;
  await page.waitForTimeout(500);
}
await page.evaluate(() => {
  const b = [...document.querySelectorAll('button')].find((x) => (x.textContent || '').includes('🐲 寻龙'));
  b?.click();
});
await page.waitForFunction(() => !!window.__yin3dDebug?.getElementAccuracy, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(12000);

const win = () => page.evaluate(async () => {
  const t0 = performance.now(); let n = 0;
  await new Promise((res) => {
    const tick = () => { n += 1; if (performance.now() - t0 > 2500) res(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  });
  const ms = performance.now() - t0;
  const e = window.__yin3dDebug;
  let objs = 0; const byLayer = {};
  e?.layers?.forEach?.((g, name) => {
    let c = 0;
    g?.traverse?.((o) => { if (o.isMesh || o.isLine || o.isPoints || o.isLineSegments) c += 1; });
    if (c) byLayer[name] = c;
    objs += c;
  });
  return {
    fps: +(n / (ms / 1000)).toFixed(1), objs, byLayer,
    calls: e?.renderer?.info?.render?.calls ?? null,
    tris: e?.renderer?.info?.render?.triangles ?? null,
  };
});

const windows = [];
for (let i = 0; i < WINDOWS; i += 1) {
  windows.push(await win());
  if (i < WINDOWS - 1) await page.waitForTimeout(4000);
}
await browser.close();

// 结论口径：取窗口里的**最大值**（首个窗口含沉降；软件渲染会整体掉到 1 左右，不可比）
const best = windows.reduce((a, b) => (b.fps > a.fps ? b : a));
const out = { tomb: TOMB, windows, best, note: '首个窗口含沉降；跨配置比较必须用同一 headless 参数' };
writeFileSync('docs/evidence/_tmp_yin3d_fps.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify({ best: { fps: best.fps, calls: best.calls, objs: best.objs, tris: best.tris }, water: best.byLayer?.water, windField: best.byLayer?.windField, rain: best.byLayer?.rain, windows: windows.map((w) => w.fps) }, null, 1));
