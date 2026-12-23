/**
 * B3340 阴宅 3D 五要素实机复检（B3315 后周期回归）
 * 配方来源：MEMORY.md B2861 修正版 + B3060/B3315 增量
 *  - 历史名墓下拉用 hasText 过滤（第一个 combobox 是城市选择器）
 *  - 🐲 寻龙 disabled 绑定 hasDem（仅 DEM 挂载）→ 等 enabled 后再点
 *  - qi 首读瞬态 → 轮询至 qi>8000 稳态
 *  - 道路图层键名 roads（非 road）
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { writeFileSync } from 'node:fs';
import { createProbeReport } from './lib/probe_assert.mjs';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3340' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3340');
  }, { token: cred.token, user: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  const out = { errors, steps: [] };
  const step = (s, v) => { out.steps.push({ s, v }); };

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  // 关公告
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }

  // 导航：阴宅风水
  const nav = page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await nav.click();
  step('nav', await nav.innerText());
  await page.waitForTimeout(1500);

  // 历史名墓下拉
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  await combo.first().waitFor({ state: 'visible', timeout: 30000 });
  await combo.first().click();
  await page.waitForTimeout(400);
  const opt = page.getByRole('option', { name: /秦始皇陵/ }).first();
  await opt.waitFor({ state: 'visible', timeout: 15000 });
  await opt.click();
  step('tomb', '秦始皇陵');
  await page.waitForTimeout(1500);

  // 等 🐲 寻龙 可用（= DEM 挂载完成）
  const findBtn = page.locator('button:has-text("寻龙")').first();
  await findBtn.waitFor({ state: 'visible', timeout: 60000 });
  let enabled = false;
  for (let i = 0; i < 200; i++) {
    if (await findBtn.isEnabled().catch(() => false)) { enabled = true; break; }
    await page.waitForTimeout(1000);
  }
  step('findBtnEnabled', enabled);
  if (!enabled) throw new Error('寻龙按钮 200s 内未启用（DEM 挂载失败？）');

  await findBtn.click();
  // B3399 修正：寻龙点穴只做分析，3D 场景尚未挂载（__yin3dDebug 为 undefined）。
  // 必须先等分析完成，再切到「🐲 寻龙」3D 视图（五要素主视图），否则读数全空——
  // B3398 的「字段面漂移」实为流程缺失，不是引擎改动。
  let bodyTxt = '';
  for (let i = 0; i < 90; i++) {
    await page.waitForTimeout(2000);
    bodyTxt = await page.evaluate(() => document.body.innerText || '');
    if (/龙脉\s*\d+\s*条/.test(bodyTxt) && !/分析中/.test(bodyTxt)) break;
  }
  const view3d = page.locator('button:has-text("寻龙")').filter({ hasNotText: '点穴' }).first();
  if (await view3d.count()) { await view3d.click().catch(() => {}); }
  await page.waitForTimeout(30000);
  // 轮询 qi 稳态（>8000，或超时后取末值）
  let dbg = null;
  for (let i = 0; i < 90; i++) {
    await page.waitForTimeout(2000);
    dbg = await page.evaluate(() => (window.__yin3dDebug ? window.__yin3dDebug.__instance ?? null : null));
    const qi = dbg?.qiArrowCount ?? 0;
    if (qi > 8000) break;
  }
  // 字段级提取（避免 three 循环引用）
  const snap = await page.evaluate(() => {
    const d = window.__yin3dDebug;
    const inst = d && (d.__instance ?? d);
    const flat = d || {};
    const layers = inst?.layers;
    const cfg = inst?.config ?? d?.config ?? {};
    const waterLayer = layers && typeof layers.get === 'function' ? layers.get('water') : null;
    const speed = cfg.layerSpeed ?? inst?.layerSpeed ?? null;
    return {
      debugKeys: d ? Object.keys(d) : null,
      instKeys: inst ? Object.keys(inst).filter((k) => /qi|wind|exag|water|dem|layer/i.test(k)) : null,
      qiArrowCount: inst?.qiArrowCount ?? flat?.qiArrowCount ?? null,
      windArrowCount: inst?.windArrowCount ?? flat?.windArrowCount ?? null,
      exaggeration: inst?.exaggeration ?? flat?.exaggeration ?? cfg.exaggeration ?? null,
      layerSpeed: speed,
      layerKeys: layers && typeof layers.keys === 'function' ? [...layers.keys()] : null,
      waterVisible: waterLayer ? (waterLayer.visible ?? true) : null,
      // B3399：引擎当前以 terrainMesh/terrainWidth 表示地形已建（demData/heightField 为旧字段）
      hasDem: !!(inst?.terrainMesh || (inst?.terrainWidth ?? 0) > 0),
      cfgKeys: cfg ? Object.keys(cfg).slice(0, 24) : null,
      layerSpeedWater: inst?.layerSpeedWater ?? null,
      layerSpeedQi: inst?.layerSpeedQi ?? null,
      layerSpeedWind: inst?.layerSpeedWind ?? null,
      layerSpeedDragon: inst?.layerSpeedDragon ?? null,
    };
  }).catch((e) => ({ error: String(e).slice(0, 160) }));
  out.debug = snap;

  // 结果面板文本（龙真伪角标）
  const bodyText = await page.evaluate(() => document.body.innerText || '');
  const pick = (re) => (bodyText.match(re) || [])[0] ?? null;
  out.words = {
    dragonTrue: pick(/龙真伪：[^\n]{0,40}/),
    verdict: pick(/裁断：[^\n]{0,20}/),
    score: pick(/综合评分[^\n]{0,20}/),
    water: pick(/水系[^\n]{0,30}/),
  };
  out.dragonLines = bodyText.split(/\r?\n/).filter((l) => l.includes('龙真伪') || l.includes('真（') || l.includes('裁断')).slice(0, 8);
  out.speedFields = {
    water: snap.layerSpeedWater ?? null,
    qi: snap.layerSpeedQi ?? null,
    wind: snap.layerSpeedWind ?? null,
    dragon: snap.layerSpeedDragon ?? null,
  };
  out.pageerrorCount = errors.length;
  await page.screenshot({ path: 'docs/evidence/_tmp_b3340_yin3d.png', fullPage: false });
  await browser.close();
  writeFileSync('_tmp_b3340_evidence.json', JSON.stringify(out, null, 1), 'utf8');
  // B3399：控制台在中文 Windows 下按 GBK 输出会破坏 JSON，改为写 UTF-8 文件 + 摘要打印
  const payload = JSON.stringify(out, null, 1);
  writeFileSync('_probe_yin3d_out.json', payload, 'utf8');
  const summary = {
    qi: out.debug?.qiArrowCount ?? null,
    wind: out.debug?.windArrowCount ?? null,
    exag: out.debug?.exaggeration ?? null,
    water: out.debug?.waterVisible ?? null,
    hasDem: out.debug?.hasDem ?? null,
    errors: (out.errors || []).length,
  };
  console.log('PROBE_SUMMARY', JSON.stringify(summary));
  // B3658：把"稳定锚"登记为 required —— 量不到必须让探针失败，而不是打印 null 就完事
  const rep = createProbeReport('yin3d-recheck');
  rep.metric('qiArrowCount', summary.qi, { required: true, min: 1 });
  rep.metric('windArrowCount', summary.wind, { required: true, min: 1 });
  rep.metric('exaggeration', summary.exag, { required: true, min: 0.1 });
  rep.metric('hasDem', summary.hasDem, { required: true });
  rep.metric('pageerrors', summary.errors, { required: true, max: 0 });
  rep.finish();
};

run().catch((e) => { console.error('FAIL', String(e).slice(0, 400)); process.exit(1); });
