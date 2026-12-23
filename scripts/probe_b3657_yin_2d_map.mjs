/**
 * B3657 探针：阴宅 **2D 地图（Leaflet）**路径的实机体检——瓦片代理改动后的回归确认
 *
 * 为什么要单独看 2D：B3631 把瓦片出站从"全局 fetch（被 ProxyAgent 劫持）"改成**自持 Agent 直连**，
 * B3636 又抬了几个传递依赖。3D 卫星路径已经反复验过，但**2D 地图是另一条渲染链**（Leaflet `<img>`），
 * 它一旦坏，表现是"地图全灰但页面不报错"，只看 3D 是发现不了的。
 *
 * 判据（都可机器判定）：
 *   ① `/api/tiles/*` 请求数 > 0，且**非 200 为 0**
 *   ② 页面里 `img[src*= /api/tiles/]` 的 `naturalWidth > 0`（真的解码成功，不是坏图占位）
 *   ③ `.leaflet-container` 存在、`pageerror` 为 0
 *
 * 只读：不点排盘、不写历史。
 * 用法：node scripts/probe_b3657_yin_2d_map.mjs [--json]
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const run = async () => {
  const lr = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3657' }),
  });
  const cred = await lr.json();
  if (!cred.token) throw new Error('login failed: ' + JSON.stringify(cred).slice(0, 200));

  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ t, u }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify(u));
    localStorage.setItem('xmsy_license_device', 'probe-b3657');
  }, { t: cred.token, u: cred.user });

  const page = await ctx.newPage();
  const tiles = { total: 0, bad: 0, statuses: {}, layers: {} };
  page.on('response', (res) => {
    const u = res.url();
    if (!u.includes('/api/tiles/')) return;
    tiles.total += 1;
    const layer = u.split('/api/tiles/')[1]?.split('/')[0] || '?';
    tiles.layers[layer] = (tiles.layers[layer] || 0) + 1;
    tiles.statuses[res.status()] = (tiles.statuses[res.status()] || 0) + 1;
    if (res.status() !== 200) tiles.bad += 1;
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 140)); });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const btn = page.locator(`button:has-text("${t}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(6000);

  const info = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('img')].filter((i) => i.src.includes('/api/tiles/'));
    const canvases = [...document.querySelectorAll('canvas')];
    return {
      tileImgs: imgs.length,
      loadedImgs: imgs.filter((i) => i.complete && i.naturalWidth > 0).length,
      canvases: canvases.map((c) => `${c.width}x${c.height}`).slice(0, 4),
      hasLeafletPane: !!document.querySelector('.leaflet-container'),
    };
  });

  const ok = tiles.total > 0 && tiles.bad === 0 && info.loadedImgs > 0 && info.hasLeafletPane && errors.length === 0;
  const out = { ok, tiles, info, errors };
  writeFileSync(`${EVID}/_tmp_b3657_yin_2d_map.json`, JSON.stringify(out, null, 1), 'utf8');
  await page.screenshot({ path: `${EVID}/_tmp_b3657_yin_2d_map.png` }).catch(() => {});
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok, tiles, info, errors: errors.length }));
  if (!ok) process.exitCode = 1;   // 探针自己也要"能失败"，不然又是一次假绿
  await browser.close();
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
