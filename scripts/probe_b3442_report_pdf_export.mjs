/**
 * B3442 实机抽查：综合报告 PDF 导出（#calculate_btn 分析 → 导出报告 → 导出 PDF 下载）
 *
 * 断言：PDF 下载成功、以 %PDF 开头、大小 > 30KB；pageerror 0。
 * 说明：出生信息使用应用默认/持久化值；若点 #calculate_btn 无报告生成，探针会记录 loading 状态并以失败退出。
 *
 * 用法：node scripts/probe_b3442_report_pdf_export.mjs（默认 :3000）
 */
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import process from 'node:process';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
installOfflineProbeAuth();

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3442_report_pdf.json';
const DL_DIR = 'docs/evidence/_tmp_b3442_dl';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3442' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3442');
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

  const out = { base: BASE, errors, steps: {} };
  const calc = page.locator('#calculate_btn').first();
  out.steps.calcBtn = await calc.count();
  if (!out.steps.calcBtn) {
    out.ok = false;
    writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
    console.log(JSON.stringify(out));
    await browser.close();
    process.exit(1);
  }
  await calc.click();
  // 等报告生成（最多 180s；以「导出报告」面板可导出 / loading 消失为准）
  await page.waitForTimeout(3000);
  const t0 = Date.now();
  while (Date.now() - t0 < 180_000) {
    const txt = await calc.innerText().catch(() => '');
    if (!/分析中|计算中|loading/i.test(txt)) break;
    await page.waitForTimeout(2000);
  }
  out.steps.calcTextAfter = (await calc.innerText().catch(() => '')).slice(0, 20);
  out.steps.calcWaitMs = Date.now() - t0;

  // 导航：导出报告
  // 侧栏该项图标是 emoji「📄」→ innerText 含图标，不能用 ^…$ 精确锚定
  const nav = page.locator('button, a').filter({ hasText: '导出报告' }).first();
  out.steps.navFound = await nav.count();
  if (out.steps.navFound) { await nav.click(); await page.waitForTimeout(2500); }

  const pdfBtn = page.locator('button', { hasText: '导出 PDF' }).first();
  out.steps.pdfBtn = await pdfBtn.count();
  if (out.steps.pdfBtn) {
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 240000 }).catch(() => null),
      pdfBtn.click(),
    ]);
    if (dl) {
      const path = `${DL_DIR}/${dl.suggestedFilename() || 'report.pdf'}`;
      await dl.saveAs(path).catch(() => {});
      let buf = Buffer.alloc(0);
      try { buf = readFileSync(path); } catch { /* ignore */ }
      out.steps.pdfBytes = buf.length;
      out.steps.pdfMagic = buf.slice(0, 5).toString('latin1');
      // B3457：证据自包含（原 sha/页数靠人工补写，重跑即丢导致锁红灯）
      out.steps.pdfPages = buf.toString('latin1').split('/Type /Page').length - 1;
      out.steps.jpegStreams = (buf.toString('latin1').match(/DCTDecode/g) || []).length;
      // B3442 优化前基线（台账 825 记录，用于 B3443 降幅断言）
      out.steps.pdfBytesBefore = 31277849;
      out.steps.pdfSha256 = createHash('sha256').update(buf).digest('hex').slice(0, 16);
      out.steps.pdfName = dl.suggestedFilename();
    } else {
      const body = await page.locator('body').innerText();
      const lines = body.split(String.fromCharCode(10)).filter((l) => /正在渲染|导出完成|导出失败/.test(l));
      out.steps.statusText = lines.slice(0, 2).join(' | ').slice(0, 160);
    }
  }
  out.ok = errors.length === 0 && out.steps.pdfBytes > 30000 && out.steps.pdfMagic === '%PDF-';
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify(out));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
