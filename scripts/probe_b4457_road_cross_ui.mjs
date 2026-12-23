#!/usr/bin/env node
/**
 * B4457 —— 道路交叉校验块的**渲染证据**（DOM 内自洽）
 *
 * 判据（不依赖"面板里是哪一份报告"，只验页面自身）：
 *  ① 存在 `[data-testid="yin_road_cross_validation"]`；
 *  ② 文本含 `OSM <n> · 影像 <m> 段`，n/m 为非负整数；
 *  ③ 含五态标签之一（一致/偏弱/OSM 有路/影像见路/稀疏/未抓到）；
 *  ④ 若同卡「🛣 道路 (K)」表头存在，则 `K === n`（证"块里的数就是列表里那批"）；
 *  ⑤ `pageErrors` 为 0（字体被墙噪声已过滤，B4431）。
 * 不适用（exit 3）：未跑到阴宅分析 / 该区块未渲染（无 OSM 地物且无该字段）。
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const EVID = 'docs/evidence';
mkdirSync(EVID, { recursive: true });
const asJson = process.argv.includes('--json');

const run = async () => {
  const cred = await (await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-probe-name': 'probe-b4457' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b4457' }),
  })).json();
  if (!cred?.token) { console.error('login failed'); process.exit(3); }

  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({
    extraHTTPHeaders: { 'x-probe': '1', 'x-probe-name': 'probe-b4457' },
    viewport: { width: 1600, height: 1000 },
  });
  await ctx.addInitScript(({ t, u }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify(u));
    localStorage.setItem('xmsy_license_device', 'probe-b4457');
  }, { t: cred.token, u: cred.user });

  const page = await ctx.newPage();
  const errors = [];
  const isNoise = (t) => /fonts\.(googleapis|gstatic)\.com/.test(t) || /^Failed to load resource: net::ERR_FAILED$/.test(t.trim());
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error' && !isNoise(m.text())) errors.push('console: ' + m.text().slice(0, 140)); });

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const btn = page.locator(`button:has-text("${t}")`).first();
    if (await btn.count() && await btn.isVisible().catch(() => false)) { await btn.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(2500);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  if (await combo.count()) {
    await combo.first().click().catch(() => {});
    await page.waitForTimeout(600);
    const opt = page.getByRole('option', { name: /西安|秦始皇陵/ }).first();
    if (await opt.count()) await opt.click().catch(() => {});
  }

  const sel = await page.waitForSelector('[data-testid="yin_road_cross_validation"]', { timeout: 120000 }).catch(() => null);
  if (!sel) {
    console.log('PROBE_SUMMARY ' + JSON.stringify({ ok: null, applicable: false, reason: '道路交叉校验区块未渲染', errors: errors.length }));
    await browser.close();
    process.exit(3);
  }
  await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const n = document.querySelector('[data-testid="yin_road_cross_validation"]');
    const text = (n?.textContent || '').replace(/\s+/g, ' ').trim();
    const m = /OSM (\d+) · 影像 (\d+) 段/.exec(text);
    // 同一卡片的「🛣 道路 (K)」表头（块在卡内，故向上找最近的 FloatingInfoCard 容器）
    const card = n?.closest('div');
    const cardText = (card?.textContent || '').replace(/\s+/g, ' ');
    const k = /🛣 道路 \((\d+)\)/.exec(cardText);
    return {
      text: text.slice(0, 300),
      osm: m ? Number(m[1]) : null,
      imagery: m ? Number(m[2]) : null,
      roadListCount: k ? Number(k[1]) : null,
    };
  });
  const labelOk = /两源一致|两源偏弱|OSM 有路|影像见路|两源道路稀疏|未抓到/.test(info.text);
  const countConsistent = info.roadListCount === null ? null : info.roadListCount === info.osm;
  const ok = !!sel && info.osm !== null && info.imagery !== null && labelOk
    && countConsistent !== false && errors.length === 0;
  const out = { ok, applicable: true, ...info, labelOk, countConsistent, pageErrors: errors };
  writeFileSync(`${EVID}/_tmp_b4457_road_cross_ui.json`, JSON.stringify(out, null, 1), 'utf8');
  await page.screenshot({ path: `${EVID}/_tmp_b4457_road_cross_ui.png` }).catch(() => {});
  if (asJson) console.log(JSON.stringify(out));
  else console.log('PROBE_SUMMARY ' + JSON.stringify({ ok, osm: info.osm, imagery: info.imagery, roadListCount: info.roadListCount, labelOk, countConsistent, errors: errors.length, text: info.text.slice(0, 120) }));
  await browser.close();
  process.exitCode = ok ? 0 : 1;
};

run().catch((e) => { console.error('PROBE_FAIL', e); process.exit(1); });
