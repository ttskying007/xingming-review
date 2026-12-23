/**
 * B3630 探针：阴宅 3D 卫星贴图 —— 新加载链（有界并发/中心优先/IDB 缓存）与配准微调的**实机证据**
 *
 * 证据口径（每项都由页面内真实行为产出，不是推断）：
 *   ① `window.__yin3dDebug.getSatelliteTileStats()` → { total, drawn, failed, zoom, 缓存命中四项 }
 *   ② 点一次「配准 →」→ `getSatelliteOffsetMeters().dx === 10`，且**网络计数不增加**（说明复用缓存秒级重贴）
 *   ③ 全程 `pageerror` / `console error` 计数
 *   ④ 截图（`docs/evidence/_tmp_b3630_satellite.png`）
 *
 * 只读：不点排盘、不写历史（阴宅分析走 /api/fengshui/yin，无库写入）。
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3630' }),
  });
  const j = await r.json();
  if (!j.token) throw new Error('login failed: ' + JSON.stringify(j).slice(0, 200));
  return j;
};

const run = async () => {
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1600, height: 1000 } });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3630');
    localStorage.removeItem('yin_sat_offset_m');   // 从零偏移开始，便于验证步进
  }, { token: cred.token, user: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text().slice(0, 160)); });

  const out = { errors, tileRequests: 0, steps: [] };
  page.on('request', (r) => { if (r.url().includes('/api/tiles/satellite/')) out.tileRequests += 1; });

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

  const findBtn = page.locator('button:has-text("寻龙")').first();
  await findBtn.waitFor({ state: 'visible', timeout: 60000 });
  for (let i = 0; i < 200; i += 1) {
    if (await findBtn.isEnabled().catch(() => false)) break;
    await page.waitForTimeout(1000);
  }
  await findBtn.click();
  for (let i = 0; i < 90; i += 1) {
    await page.waitForTimeout(2000);
    const t = await page.evaluate(() => document.body.innerText || '');
    if (/龙脉\s*\d+\s*条/.test(t) && !/分析中/.test(t)) break;
  }
  const view3d = page.locator('button:has-text("寻龙")').filter({ hasNotText: '点穴' }).first();
  if (await view3d.count()) await view3d.click().catch(() => {});

  // 等贴图统计出现（new：drawn>0 或 failed>0 都算流程跑完；超时 120s 如实记录 null）
  let stats = null;
  for (let i = 0; i < 60; i += 1) {
    await page.waitForTimeout(2000);
    stats = await page.evaluate(() => {
      const d = window.__yin3dDebug;
      const inst = d && (d.__instance ?? d);
      try { return inst?.getSatelliteTileStats?.() ?? null; } catch { return null; }
    }).catch(() => null);
    if (stats && (stats.drawn > 0 || stats.failed > 0)) break;
  }
  out.stats = stats;
  out.tileRequestsAfterLoad = out.tileRequests;

  // 配准微调：点一次「→」（东移 10m）→ 偏移生效、且**网络请求数不增加**（缓存复用）
  const reqBefore = out.tileRequests;
  const nudge = page.locator('button[title="影像向东移 10m"]').first();
  const hasNudge = await nudge.count() > 0;
  out.nudgeDiag = {
    count: await nudge.count(),
    visible: hasNudge ? await nudge.isVisible().catch(() => null) : null,
    text: hasNudge ? await nudge.innerText().catch(() => null) : null,
    lsBefore: await page.evaluate(() => localStorage.getItem('yin_sat_offset_m')).catch(() => null),
  };
  if (hasNudge) {
    // 遮挡防御（AGENTS §13.4）：直接派发 DOM click，避免被覆盖层吃掉
    await page.evaluate(() => {
      const b = document.querySelector('button[title="影像向东移 10m"]');
      if (b) b.click();
    }).catch(() => {});
    await page.waitForTimeout(4000);
  }
  out.nudgeDiag.lsAfter = await page.evaluate(() => localStorage.getItem('yin_sat_offset_m')).catch(() => null);
  // 重贴后的统计（同样 36 块）：ms 应显著小于首次（缓存命中）
  out.statsAfterNudge = await page.evaluate(() => {
    const d = window.__yin3dDebug;
    const inst = d && (d.__instance ?? d);
    try { return inst?.getSatelliteTileStats?.() ?? null; } catch { return null; }
  }).catch(() => null);
  out.nudge = {
    present: hasNudge,
    offset: await page.evaluate(() => {
      const d = window.__yin3dDebug;
      const inst = d && (d.__instance ?? d);
      try { return inst?.getSatelliteOffsetMeters?.() ?? null; } catch { return null; }
    }).catch(() => null),
    tileRequestsDelta: out.tileRequests - reqBefore,
  };

  await page.screenshot({ path: `${EVID}/_tmp_b3630_satellite.png` }).catch(() => {});
  writeFileSync(`${EVID}/_tmp_b3630_satellite.json`, JSON.stringify(out, null, 1));
  console.log('PROBE_SUMMARY ' + JSON.stringify({
    stats: out.stats, statsAfterNudge: out.statsAfterNudge, tileRequests: out.tileRequests, nudge: out.nudge, errors: errors.length,
  }));
  await browser.close();
};

run().catch((e) => { console.error('PROBE_FAIL', String(e).slice(0, 300)); process.exit(1); });
