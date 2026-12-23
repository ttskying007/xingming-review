/**
 * B3384 阴宅平原实机复检（B3383 平洋龙法回归）
 * 选点：开封（华北平原）——目标验证「平洋龙法：藕断丝连/散断/失踪迹」行是否出现，
 *       并回归 3D 五要素与 0 pageerror。
 * 配方复用 scripts/probe_yin3d_3d_recheck.mjs（B3340）：
 *  - 首个 combobox 是城市选择器（开封从这里选）；历史名墓下拉须 hasText 过滤
 *  - 🐲 寻龙 disabled 绑定 hasDem → 等 enabled 再点
 */
import { chromium } from 'playwright';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const CITY = process.env.PROBE_CITY || '开封';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3384' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3384');
  }, { token: cred.token, user: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') errors.push('[console] ' + m.text().slice(0, 300)); });
  page.on('pageerror', (e) => errors.push(String(e && e.stack ? e.stack : e).slice(0, 600)));
  const steps = [];
  const step = (s, v) => steps.push({ s, v });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 120000 });
  // 清分析缓存（否则同一坐标会命中上次缓存，看不到引擎改动效果）
  await page.evaluate(() => new Promise((res) => {
    try { const r = indexedDB.deleteDatabase('xmsy_cache'); r.onsuccess = r.onerror = r.onblocked = () => res(true); } catch { res(false); }
  }));
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }

  const nav = page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first();
  await nav.waitFor({ state: 'visible', timeout: 30000 });
  await nav.click();
  await page.waitForTimeout(1500);

  // 城市选择器：第一个 combobox（无 hasText 过滤）
  const cityCombo = page.locator('button[role="combobox"]').first();
  await cityCombo.waitFor({ state: 'visible', timeout: 30000 });
  await cityCombo.click();
  await page.waitForTimeout(400);
  const cityOpt = page.getByRole('option', { name: new RegExp(CITY) }).first();
  await cityOpt.waitFor({ state: 'visible', timeout: 15000 });
  await cityOpt.click();
  step('city', CITY);
  await page.waitForTimeout(2000);

  // 步骤2：地图选点（新流程要求先点图，寻龙按钮才启用）
  const mapBox = await page.locator('.leaflet-container').first().boundingBox().catch(() => null);
  if (mapBox) {
    await page.mouse.click(mapBox.x + mapBox.width / 2, mapBox.y + mapBox.height / 2);
    step('mapClick', 'center');
    await page.waitForTimeout(1500);
  }

  const findBtn = page.locator('button:has-text("寻龙点穴")').first();
  await findBtn.waitFor({ state: 'visible', timeout: 60000 });
  let enabled = false;
  for (let i = 0; i < 240; i++) {
    if (await findBtn.isEnabled().catch(() => false)) { enabled = true; break; }
    await page.waitForTimeout(1000);
  }
  step('findBtnEnabled', enabled);
  if (!enabled) throw new Error('寻龙按钮未启用（DEM 挂载失败）');

  await findBtn.click();
  // 等待结果面板出现「平洋龙法」或「龙脉特征」区块，最多 180s
  let found = null;
  for (let i = 0; i < 120; i++) {
    await page.waitForTimeout(2000);
    const txt = await page.evaluate(() => document.body.innerText || '');
    // B3656：这里原本是 new RegExp('平洋龙法[：:]([\s\S]{0,24})')——普通字符串里的 \s 就是字母 s，
    // 字符类退化成 [sS]，几乎永远匹配不到（B3655 同款坑）。改用正则字面量。
    const m = txt.match(/平洋龙法[：:]([\s\S]{0,24})/);
    if (m) { found = m[1]; break; }
    if (/龙脉特征/.test(txt) && !/分析中/.test(txt) && i > 10) break;
  }
  const bodyText = await page.evaluate(() => document.body.innerText || '');
  const pIdx = bodyText.indexOf('平洋龙法');
  if (pIdx >= 0) console.log('PLAIN_CTX', JSON.stringify(bodyText.slice(pIdx, pIdx + 120)));
  const pick = (re) => (bodyText.match(re) || [])[0] ?? null;
  const dbg = await page.evaluate(() => {
    const d = window.__yin3dDebug;
    const inst = d && (d.__instance ?? d);
    return {
      qiArrowCount: inst?.qiArrowCount ?? null,
      windArrowCount: inst?.windArrowCount ?? null,
      exaggeration: inst?.exaggeration ?? null,
      hasDem: !!(inst?.demData || inst?.heightField || inst?.terrainData),
    };
  }).catch((e) => ({ error: String(e).slice(0, 120) }));

  // 读取 IndexedDB 中最近一次 yin 缓存报告，核实引擎实际输出（排除展示层误读）
  const cacheDigest = await page.evaluate(() => new Promise((res) => {
    const out = { keys: [], veins: null, degradation: null, terrain: null, fb: null };
    try {
      const req = indexedDB.open('xmsy_cache');
      req.onsuccess = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('computed_data')) { res(out); return; }
        const tx = db.transaction('computed_data', 'readonly');
        const store = tx.objectStore('computed_data');
        const all = store.getAllKeys();
        all.onsuccess = () => {
          const keys = (all.result || []).filter((k) => String(k).startsWith('yin:'));
          out.keys = keys.slice(-3);
          if (!keys.length) { res(out); return; }
          const g = store.get(keys[keys.length - 1]);
          g.onsuccess = () => {
            const val = g.result;
            out.valKeys = val && Object.keys(val);
            const data = val && val.data;
            out.dataKeys = data && typeof data === 'object' ? Object.keys(data).slice(0, 20) : typeof data;
            const rep = data && (data.report || data);
            out.repKeys = rep && typeof rep === 'object' ? Object.keys(rep).slice(0, 20) : null;
            const d0 = (rep && Array.isArray(rep.results) ? rep.results[0] : rep && rep.results) || null;
            const d = (d0 && d0.details) || (rep && rep.details) || d0;
            out.dKeys = d && typeof d === 'object' ? Object.keys(d).slice(0, 24) : null;
            const vs = d && d.dragonVeins;
            out.veins = Array.isArray(vs) ? vs.length : null;
            out.fb = Array.isArray(vs) ? vs.filter((v) => v.plainFallback).length : null;
            out.lv = Array.isArray(vs) ? vs.map((v) => v.level).join(',') : null;
            out.degradation = d && d.veinDegradation ? { level: d.veinDegradation.level, real: d.veinDegradation.realVeinCount } : null;
            out.terrain = (rep && rep.terrainType) || (d && d.terrainType);
            res(out);
          };
          g.onerror = () => res(out);
        };
        all.onerror = () => res(out);
      };
      req.onerror = () => res(out);
    } catch { res(out); }
  }));
  console.log('CACHE_DIGEST', JSON.stringify(cacheDigest));

  // B3390：点击「30m 精度复评」CTA，验证按 2.5km 半宽重算（PROBE_CLICK_CTA=1 时启用）
  let rerun = null;
  if (process.env.PROBE_CLICK_CTA === '1') {
    const cta = page.locator('button:has-text("30m 精度复评")').first();
    const hasCta = await cta.count() > 0;
    if (hasCta) {
      await cta.click();
      let sawNew = false;
      for (let i = 0; i < 120; i++) {
        await page.waitForTimeout(2000);
        const t = await page.evaluate(() => document.body.innerText || '');
        if (/半宽 2\.5km/.test(t) && !/分析中/.test(t)) { sawNew = true; break; } // B3656：字面量（原 new RegExp('\.') 退化成任意字符）
      }
      const t2 = await page.evaluate(() => document.body.innerText || '');
      const idx = t2.indexOf('平洋龙法');
      rerun = {
        clicked: true,
        sawNewRange: sawNew,
        rangeLine: (t2.match(/半径\n[^\n]{0,30}/) || [])[0] ?? null, // B3656：字面量（原 new RegExp('\n[^\n]') 语义虽对，但和转义坑混在一起难辨）
        plainLine: idx >= 0 ? t2.slice(idx, idx + 60) : null,
        errCount: errors.length,
      };
    } else {
      rerun = { clicked: false, reason: 'CTA 未找到' };
    }
    console.log('RERUN', JSON.stringify(rerun));
  }

  await page.screenshot({ path: 'docs/evidence/_tmp_b3384_plain_dragon.png', fullPage: false }).catch(() => {});

  console.log(JSON.stringify({
    steps,
    plainRow: found,
    words: {
      dragonTrue: pick(/龙真伪：[^\n]{0,40}/),
      veinCount: pick(/龙脉[^\n]{0,10}?\d+\s*条/),
      plainAny: pick(/平洋[^\n]{0,30}/),
    },
    dbg,
    errors,
  }, null, 1));
  await browser.close();
};

run().catch((e) => { console.error('PROBE_FAIL', String(e).slice(0, 300)); process.exit(1); });
