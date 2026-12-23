#!/usr/bin/env node
/**
 * B5697（复审 §06/§07 地图定位）—— **2D 控制点投影误差**（独立 Web Mercator 实现 vs Leaflet 投影）。
 *
 * 做法：在真实 2D 地图上取 9 个控制点（中心 + 四角 + 四边中点，按当前视口归一化），
 * 逐缩放档（由当前 zoom 起 ±0 / +1 / +2，夹在 [10,18]）：
 *   ① `map.latLngToContainerPoint([lat,lng])`（被测）
 *   ② 用**独立公式**算同一 latlng 的容器像素（Web Mercator：世界像素 − 视口像素原点）
 *   ③ 记录每点 dx/dy 与 euclid 误差，统计 P95 / max（CSS px）
 * 判据：P95 ≤ 2 CSS px（复审建议线），max ≤ 3。
 *
 * 只读：不改数据，只调用 map.setZoom 后恢复。
 * 退出码：0 通过；1 超阈值；3 环境不可用（没有 2D map）。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath } from './lib/out_path.mjs';
import { installOfflineProbeAuth, resolveProbeToken } from './lib/probe_auth.mjs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || evidencePath('_tmp_b5697_map_control_points.json');
installOfflineProbeAuth();
const cred = await resolveProbeToken({ base: BASE, deviceId: 'probe-b5697', modules: ['fengshui', 'mingli'] });

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
const out = { at: new Date().toISOString(), zooms: {}, pageErrors: [] };
let code = 0;
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5697', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', 'probe-b5697');
  }, { t: cred.token });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => out.pageErrors.push(String(e).slice(0, 160)));
  let report = null;
  page.on('response', async (res) => { if (res.url().includes('/api/fengshui/yin') && res.status() === 200 && !report) { try { report = await res.json(); } catch { /* */ } } });

  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(1500);
  for (const t of ['我知道了', '知道了']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  for (let i = 0; i < 40 && !(await combo.count()); i += 1) await page.waitForTimeout(500);
  if (await combo.count()) {
    await combo.first().click(); await page.waitForTimeout(300);
    await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
  }
  for (let i = 0; i < 200 && !report; i += 1) await page.waitForTimeout(250);
  if (!report) { console.error('[b5697] 没有报告'); code = 3; }
  if (!code) {
    await page.waitForTimeout(4000);
    const r = await page.evaluate(() => {
      const map = window.__yin2dDebug?.map;
      if (!map?.latLngToContainerPoint || !map.getSize) return null;
      const size = map.getSize();
      const center = map.getCenter();
      const z0 = map.getZoom();
      // 视口归一化 9 点（中心 / 四角 / 四边中）
      const fracs = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9], [0.5, 0.1], [0.5, 0.9], [0.1, 0.5], [0.9, 0.5]];
      /** 独立 Web Mercator 实现：latlng → 世界像素 → 容器像素 */
      const mercator = (lat, lng, z) => {
        const scale = 256 * Math.pow(2, z);
        const x = ((lng + 180) / 360) * scale;
        const rad = (lat * Math.PI) / 180;
        const y = ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * scale;
        return [x, y];
      };
      const results = [];
      const zooms = [...new Set([Math.max(10, z0 - 2), Math.max(10, z0 - 1), z0, Math.min(18, z0 + 1), Math.min(18, z0 + 2)].filter((z) => z >= 10 && z <= 18))];
      for (const z of zooms) {
        map.setZoom(z, { animate: false });
        const s2 = map.getSize();
        const c2 = map.getCenter();
        const pxOrigin = map.getPixelOrigin();     // 世界像素原点（与当前 zoom 对应）
        const errs = [];
        for (const [fx, fy] of fracs) {
          // 生成控制点 latlng：以当前中心为基准偏移（用 map.containerPointToLatLng 由真实投影反推 → 再用独立公式正推，检验一致）
          const pRef = [Math.round(fx * s2.x), Math.round(fy * s2.y)];
          const ll = map.containerPointToLatLng(pRef);
          const got = map.latLngToContainerPoint(ll);
          const [wx, wy] = mercator(ll.lat, ll.lng, z);
          const want = [wx - pxOrigin.x, wy - pxOrigin.y];
          const dx = got.x - want[0], dy = got.y - want[1];
          errs.push({ lat: ll.lat, lng: ll.lng, dx: Number(dx.toFixed(4)), dy: Number(dy.toFixed(4)), e: Number(Math.hypot(dx, dy).toFixed(4)) });
        }
        errs.sort((a, b) => a.e - b.e);
        const p95 = errs[Math.min(errs.length - 1, Math.ceil(0.95 * errs.length) - 1)].e;
        results.push({ zoom: z, p95, max: errs[errs.length - 1].e, n: errs.length, errs });
      }
      map.setZoom(z0, { animate: false });
      return { z0, size: [size.x, size.y], center: [center.lat, center.lng], results };
    });
    if (!r) { console.error('[b5697] 没有 __yin2dDebug.map'); code = 3; }
    else {
      out.z0 = r.z0; out.size = r.size; out.center = r.center;
      for (const z of r.results) out.zooms[z.zoom] = { n: z.n, p95: z.p95, max: z.max, errs: z.errs };
      const worst = Math.max(...r.results.map((z) => z.p95));
      out.worstP95 = worst;
      if (worst > 2) { console.error(`[b5697] 控制点投影 P95=${worst} > 2 CSS px`); code = 1; }
      if (out.pageErrors.length) { console.error(`[b5697] pageerror ${out.pageErrors.length}`); code = 1; }
    }
  }
  if (code === 0) {
    const zs = Object.entries(out.zooms).map(([z, v]) => `z${z}:p95=${v.p95}px(max ${v.max})`).join(' ');
    console.log(`PROBE_ASSERT ok [b5697-map-control] 视口 ${out.size?.join('x')} ${zs} pageerror=${out.pageErrors.length}`);
  }
} finally {
  try { fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1)); } catch { /* ignore */ }
  await browser.close();
}
process.exit(code);
