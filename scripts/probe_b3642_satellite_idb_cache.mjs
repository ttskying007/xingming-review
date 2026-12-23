/**
 * B3642 探针：卫星瓦片 **IndexedDB 跨会话缓存**到底生效吗（用户反馈「缓存效果差」的硬验证）
 *
 * 背景：B3630 给卫星瓦片加了「内存 LRU + IndexedDB 14 天」双缓存，但当时用 headless 默认上下文
 * （每次全新 profile）只能证明**同一会话内**复用（nudge 重贴 7ms），
 * `idb:0` 被如实记为"跨会话未验证"。而用户的抱怨恰恰是"关掉再开又要重下"。
 *
 * 做法：`launchPersistentContext(<临时 profile 目录>)` —— 同一 profile 连开两次会话：
 *   ①第一次：全冷（network 应 ≈ 瓦片数，idb ≈ 0）
 *   ②关掉浏览器、**保留 profile**，再开第二次同流程 → 期望 idb > 0 且 network 明显下降
 * 两轮都记录 `getSatelliteTileStats()` 与页面内网络计数。
 *
 * 只读：不点排盘、不写历史（阴宅分析走 /api/fengshui/yin）。
 * 用法：node scripts/probe_b3642_satellite_idb_cache.mjs
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-probe_b3642_satellite_idb_ca'), 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3642' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed: ' + JSON.stringify(j).slice(0, 200));
  return j;
};

/** 跑一轮：返回贴图统计 + 网络瓦片计数 */
const oneRun = async (userDataDir, cred) => {
  const ctx = await chromium.launchPersistentContext(userDataDir, {
    executablePath: EXEC,
    headless: true,
    viewport: { width: 1600, height: 1000 },
  });
  const page = ctx.pages()[0] ?? await ctx.newPage();
  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3642');
    localStorage.setItem('xmsy_perf_log', '1');
    localStorage.removeItem('yin_sat_offset_m');
  }, { token: cred.token, user: cred.user });

  let tileReq = 0;
  const tileUrls = [];
  page.on('request', (r) => {
    const u = r.url();
    if (u.includes('/api/tiles/satellite/')) { tileReq += 1; if (tileUrls.length < 400) tileUrls.push(u.replace(BASE, '')); }
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  const nav = page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await nav.click();
  await page.waitForTimeout(1200);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  await combo.first().waitFor({ state: 'visible', timeout: 30000 });
  await combo.first().click();
  await page.waitForTimeout(400);
  await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
  await page.waitForTimeout(1500);

  // 注意：工具栏里既有「寻龙点穴」（触发分析）又有「🐲 寻龙」（3D 视图，未分析时 disabled）。
  // 必须按精确文案定位，否则会等到一个永远 disabled 的按钮（本探针首版就踩了）。
  const findBtn = page.locator('button:has-text("寻龙点穴")').first();
  await findBtn.waitFor({ state: 'visible', timeout: 60000 });
  for (let i = 0; i < 200; i += 1) {
    if (await findBtn.isEnabled().catch(() => false)) break;
    await page.waitForTimeout(1000);
  }
  await findBtn.click();
  for (let i = 0; i < 120; i += 1) {
    await page.waitForTimeout(1000);
    const t = await page.evaluate(() => document.body.innerText || '');
    if (/龙脉\s*\d+\s*条/.test(t) && !/分析中/.test(t)) break;
  }
  const view3d = page.locator('button:has-text("寻龙")').filter({ hasNotText: '寻龙点穴' }).first();
  const view3dCount = await view3d.count();
  const view3dEnabled = view3dCount ? await view3d.isEnabled().catch(() => null) : null;
  if (view3dCount && view3dEnabled) await view3d.click({ timeout: 10000 }).catch(() => {});
  // 兜底：若 3D 场景没挂上（第二会话可能走"结果已缓存"的不同渲染路径），再点一次视图模式里的 3D
  let debugPresent = await page.evaluate(() => !!(window.__yin3dDebug)).catch(() => false);
  if (!debugPresent) {
    const alt = page.locator('button:has-text("3D")').first();
    if (await alt.count() && await alt.isEnabled().catch(() => false)) await alt.click().catch(() => {});
    await page.waitForTimeout(1500);
    debugPresent = await page.evaluate(() => !!(window.__yin3dDebug)).catch(() => false);
  }

  let stats = null;
  for (let i = 0; i < 60; i += 1) {
    await page.waitForTimeout(1000);
    stats = await page.evaluate(() => {
      const d = window.__yin3dDebug;
      const inst = d && (d.__instance ?? d);
      try { return inst?.getSatelliteTileStats?.() ?? null; } catch { return null; }
    }).catch(() => null);
    if (stats && (stats.drawn > 0 || stats.failed > 0)) break;
  }
  // ★ 关键一步：**同会话内重建引擎**（切回 2D 再切回 3D）——内存缓存随实例销毁，
  //   IDB 保留；若 bbox/zoom 不变，则第二次贴图应 idb≈N、network≈0。
  //   这一条比"开两次浏览器"更可靠：跨会话时分析缓存会让 bbox 变化（实测第二轮直接跳到 z15，
  //   瓦片集完全不同 → 0 命中是合法的，不能据此判定缓存坏）。
  const to2d = page.locator('button:has-text("2D")').first();
  let remount = { switched: false, stats: null, tileReqDelta: null };
  if (await to2d.count() && await to2d.isEnabled().catch(() => false)) {
    const before = tileReq;
    await to2d.click().catch(() => {});
    await page.waitForTimeout(1200);
    await view3d.click({ timeout: 10000 }).catch(() => {});
    remount.switched = true;
    for (let i = 0; i < 40; i += 1) {
      await page.waitForTimeout(1000);
      const st = await page.evaluate(() => {
        const d = window.__yin3dDebug;
        const inst = d && (d.__instance ?? d);
        try { return inst?.getSatelliteTileStats?.() ?? null; } catch { return null; }
      }).catch(() => null);
      if (st && (st.drawn > 0 || st.failed > 0)) { remount.stats = st; break; }
    }
    remount.tileReqDelta = tileReq - before;
  }

  // 关掉 ctx 前再看一眼（第二次贴图可能更完整）
  await page.waitForTimeout(1500);
  const statsFinal = await page.evaluate(() => {
    const d = window.__yin3dDebug;
    const inst = d && (d.__instance ?? d);
    try { return inst?.getSatelliteTileStats?.() ?? null; } catch { return null; }
  }).catch(() => null);
  const idbCount = await page.evaluate(async () => {
    try {
      const db = await new Promise((res, rej) => {
        const r = indexedDB.open('xmsy_sat_tiles', 1);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
      const names = [...db.objectStoreNames];
      if (!names.length) return { stores: [] };
      const tx = db.transaction(names[0], 'readonly');
      const count = await new Promise((res) => {
        const cr = tx.objectStore(names[0]).count();
        cr.onsuccess = () => res(cr.result);
        cr.onerror = () => res(-1);
      });
      const keys = await new Promise((res) => {
        const kr = tx.objectStore(names[0]).getAllKeys();
        kr.onsuccess = () => res(kr.result || []);
        kr.onerror = () => res([]);
      });
      return { stores: names, count, sample: keys.slice(0, 3), keys };
    } catch (e) { return { error: String(e).slice(0, 120) }; }
  }).catch(() => null);
  await ctx.close();
  return { stats, statsFinal, remount, tileReq, tileUrls: tileUrls.slice(0, 60), idbCount, errors, view3d: { count: view3dCount, enabled: view3dEnabled, debugPresent } };
};

const run = async () => {
  const cred = await login();
  const dir = mkdtempSync(path.join(os.tmpdir(), 'b3642-profile-'));
  const first = await oneRun(dir, cred);
  const second = await oneRun(dir, cred);
  const out = { profileDir: dir, first, second };
  writeFileSync(`${EVID}/_tmp_b3642_satellite_idb.json`, JSON.stringify(out, null, 1));
  const brief = (r) => ({
    stats: r.stats, final: r.statsFinal, tileReq: r.tileReq, idb: r.idbCount, errors: r.errors.length,
  });
  console.log('PROBE_SUMMARY ' + JSON.stringify({ first: brief(first), second: brief(second) }));
  rmSync(dir, { recursive: true, force: true });
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
