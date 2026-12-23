/**
 * B3439 实机抽查：阴宅结果「导出风水报告（打印窗口）」与「导出 KML」两条导出链路
 *
 * - 报告：点击 → window.open 打印页（HTML 由 buildFengshuiPrintHTML 生成）→ 断言窗口有内容且含关键段落
 * - KML：点击 → 浏览器下载 .kml（或 blob）→ 断言内容含 <kml/<Placemark
 * 做法：context 注入 window.print=noop（避免打印对话框阻塞）
 *
 * 用法：
 *   PROBE_BASE=http://127.0.0.1:3140 node scripts/probe_b3439_yin_exports.mjs
 */
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3439_yin_exports.json';
const DL_DIR = 'docs/evidence/_tmp_b3439_dl';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3439' }),
  });
  const j = await r.json(); if (!j.token) throw new Error('login failed'); return j;
};

const run = async () => {
  mkdirSync(DL_DIR, { recursive: true });
  const cred = await login();
  const browser = await chromium.launch({ executablePath: EXEC, headless: true });
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1680, height: 1000 }, acceptDownloads: true });
  await ctx.addInitScript(({ token, user }) => {
    localStorage.setItem('xmsy_license_token', token);
    localStorage.setItem('xmsy_license_user', JSON.stringify(user));
    localStorage.setItem('xmsy_license_device', 'probe-b3439');
    // 打印对话框在 headless 下会阻塞 → 置空
    window.print = () => {};
  }, { token: cred.token, user: cred.user });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForTimeout(2500);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.locator(`button:has-text("${t}")`).first();
    if (await b.count() && await b.isVisible().catch(() => false)) { await b.click().catch(() => {}); break; }
  }
  await page.locator('button, a').filter({ hasText: /^阴宅风水$/ }).first().click();
  await page.waitForTimeout(1500);
  const combo = page.locator('button[role="combobox"]', { hasText: '选择历史名墓' });
  await combo.first().waitFor({ state: 'visible', timeout: 30000 });
  await combo.first().click();
  await page.waitForTimeout(400);
  await page.getByRole('option', { name: /秦始皇陵/ }).first().click();
  await page.waitForTimeout(1200);
  await page.locator('button:has-text("寻龙点穴")').first().click();
  await page.getByText('寻穴范围', { exact: true }).first().waitFor({ state: 'visible', timeout: 180000 });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 12; i++) { await page.evaluate(() => window.scrollBy(0, 800)); await page.waitForTimeout(250); }

  const out = { base: BASE, errors, steps: {} };

  // ① 报告导出（window.open 打印页）
  const expBtn = page.locator('button', { hasText: '导出风水报告' }).first();
  out.steps.exportBtn = await expBtn.count();
  if (out.steps.exportBtn) {
    const [popup] = await Promise.all([
      page.waitForEvent('popup', { timeout: 30000 }).catch(() => null),
      expBtn.click(),
    ]);
    if (popup) {
      await popup.waitForLoadState('domcontentloaded').catch(() => {});
      await popup.waitForTimeout(2000);   // document.write 后再读
      const html = await popup.content().catch(() => '');
      out.steps.popupHtmlLen = html.length;
      out.steps.popupHasTitle = html.includes('阴宅') || html.includes('寻龙');
      out.steps.popupHasScore = /评分|分/.test(html);
      // B3449：阴宅报告里是否真的带图（地图/标注）——与综合报告（纯 SVG）区分
      out.steps.popupDataImageCount = (html.match(/data:image\//g) || []).length;
      out.steps.popupJpegCount = (html.match(/data:image\/jpeg/g) || []).length;
      out.steps.popupSvgCount = (html.match(/<svg/g) || []).length;
      await popup.close().catch(() => {});
    } else {
      out.steps.popupHtmlLen = 0;
    }
  }

  // ② KML 导出（下载）
  const kmlBtn = page.locator('button', { hasText: /KML/i }).first();
  out.steps.kmlBtn = await kmlBtn.count();
  if (out.steps.kmlBtn) {
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 30000 }).catch(() => null),
      kmlBtn.click(),
    ]);
    if (dl) {
      const path = `${DL_DIR}/${dl.suggestedFilename() || 'out.kml'}`;
      await dl.saveAs(path).catch(() => {});
      let s = '';
      try { s = readFileSync(path, 'utf8'); } catch { s = ''; }
      out.steps.kmlFile = path;
      out.steps.kmlLen = s.length;
      out.steps.kmlHasMarker = /<Placemark/.test(s) || /<kml/i.test(s);
      // B3449：证据自包含（曾靠人工补写 sha/head，re-run 即丢失）
      out.steps.kmlSha256 = createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
      out.steps.kmlHead = s.slice(0, 120);
    } else {
      out.steps.kmlLen = 0;
    }
  }

  out.ok = errors.length === 0 && out.steps.popupHtmlLen > 2000 && out.steps.popupHasTitle === true
    && out.steps.kmlBtn > 0 && out.steps.kmlLen > 200 && out.steps.kmlHasMarker === true;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
