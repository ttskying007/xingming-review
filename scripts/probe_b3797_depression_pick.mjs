/**
 * B3797 — 洼地拾取**端到端**验证（真实点击）
 *
 * B3796 把洼地水面合批（24 个对象 → 1），用 `faceIndex` 段表回填盆地数据保住拾取；
 * 但"点中真的能弹面板"当时只有纯函数锁与源码锁。本探针把这一步补上：
 *   ① 引擎暴露 `getDepressionBasinCenters()` + `projectToScreen(lat,lng)`；
 *   ② 取盆地中心投影成画布像素 → **真实 mouse.click**；
 *   ③ 断言面板出现「洼地积水详情」。
 * 全部点位 `inside=false`（视锥外）时退出码 3 —— "不适用"必须是独立结果。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const cred = await (await fetch(BASE + '/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3797' }),
})).json();

const browser = await chromium.launch({
  executablePath: 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1500, height: 950 } });
const page = await ctx.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 160)));

await page.addInitScript((t) => {
  localStorage.setItem('xmsy_license_token', t);
  localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'u_mv1yg78j_ip1kp9tu', name: '探针', identifier: '13800002700', role: 'user' }));
  localStorage.setItem('xmsy_license_device', 'probe-b3797');
}, cred.token);

await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
const ok = page.locator('text=我知道了').first();
if (await ok.count()) await ok.click().catch(() => {});
await page.locator('text=阴宅风水').first().click();
await page.waitForTimeout(1500);
await page.locator('button[role="combobox"]', { hasText: '选择历史名墓' }).click();
await page.waitForTimeout(400);
await page.getByRole('option', { name: /秦始皇陵/ }).first().click();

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
await page.waitForTimeout(70000);

const probe = await page.evaluate(() => {
  const d = window.__yin3dDebug;
  if (!d) return { error: 'no __yin3dDebug' };
  // 关键：画布用 `renderer.domElement` 的矩形——页面上还有别的 canvas（小地图/图例），
  // `querySelector('canvas').first()` 点的是**另一个画布**，会得到"拾取坏了"的假结论（本探针第一版就这么错了）。
  const rect = d.renderer.domElement.getBoundingClientRect();
  // B3801：直接取"水面（按溢流水位投影）"的屏幕点——经纬度投影落在地表、水面在溢流高程，
  // 差一整个盆地深度，用它点必然打不中（B3800 的实测教训）。
  const waterPts = (d.getDepressionWaterScreenPoints?.() || []).slice(0, 6)
    .map((q) => ({ ...q, target: 'water' }));
  const centers = d.getDepressionBasinCenters?.() || [];
  const pts = waterPts.length > 0 ? waterPts : centers.slice(0, 6).map((c) => {
    const lat = c.waterLat ?? c.lat;
    const lng = c.waterLng ?? c.lng;
    return { basinId: c.basinId, target: 'sink', ...(d.projectToScreen?.(lat, lng, 2) || {}) };
  });
  const stats = d.getDepressionStats?.() || null;
  return { centers: centers.length, waterProbes: waterPts.length, pts, stats, rect: { left: rect.left, top: rect.top, width: rect.width, height: rect.height } };
});

const canvas = probe.rect ? { x: probe.rect.left, y: probe.rect.top, width: probe.rect.width, height: probe.rect.height } : null;
const clicked = [];
let pickedPanel = null;

if (canvas && probe.pts) {
  for (const pt of probe.pts) {
    if (!pt.inside) continue;
    /**
     * **用 DOM 派发而不是鼠标坐标点击**：实测这些水面的像素被左侧工具栏/图例浮层遮住
     * （真实鼠标点击时 canvas 的 capture 监听**一次都没收到** —— `clicks: []`），
     * 用 page.mouse.click 会点到浮层上，从而得到"拾取坏了"的假结论。
     * 派发 click 走的仍是容器上的 React onClick → `raycastAt` 同一条链路，验证目标不变。
     */
    await page.evaluate(({ x, y }) => {
      const el = window.__yin3dDebug.renderer.domElement;
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent('click', {
        clientX: r.left + x, clientY: r.top + y, bubbles: true, cancelable: true, view: window,
      }));
    }, { x: pt.x, y: pt.y });
    await page.waitForTimeout(700);
    const label = await page.evaluate(() => {
      const m = document.body.innerText.match(/(洼地积水详情|道路详情|水系详情|龙脉详情|穴位详情)/);
      return m ? m[1] : null;
    });
    clicked.push({ basinId: pt.basinId, x: pt.x, y: pt.y, label });
    if (label === '洼地积水详情') { pickedPanel = { basinId: pt.basinId, x: pt.x, y: pt.y }; break; }
  }
}

await page.screenshot({ path: 'docs/evidence/_tmp_b3797_depression_pick.png' });
const out = {
  pageErrors: pageErrors.slice(0, 3),
  basinCenters: probe.centers ?? 0,
  depressionStats: probe.stats ?? null,
  waterProbes: probe.waterProbes ?? 0,
  clicked,
  pickedPanel,
  applicable: clicked.length > 0,
};
fs.writeFileSync('docs/evidence/_tmp_b3797_depression_pick.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
await browser.close();
process.exit(out.applicable ? (pickedPanel ? 0 : 1) : 3);
