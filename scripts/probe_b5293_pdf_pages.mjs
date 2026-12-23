#!/usr/bin/env node
/**
 * B5293 —— **导出 PDF 的真实页数 vs「预估 N 页」**
 *
 * 由来：ExportPanel 的「预估 N 页」来自 `section_registry.estimatedPages`（命理默认合计 ~157 页），
 * 但真实 PDF 由 html2canvas 逐章渲染 + 按 A4 切片；两者是否同一量级**此前没人量过**。
 * 本探针跑一次真实导出（21 章默认），抓下载文件、数 `/Type /Page`，并与 UI 的「预估 N 页」并列。
 *
 * 用法：PROBE_BASE=http://127.0.0.1:3208 node scripts/probe_b5293_pdf_pages.mjs
 * 输出：`docs/evidence/_tmp_b5293_pdf_pages.json` + `_tmp_b5293_report.pdf`
 * 退出码：0 导出成功且页数合理；2 断言失败；3 环境不可用。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5293_pdf_pages.json';
const PDF = 'docs/evidence/_tmp_b5293_report.pdf';
const WAIT = Number(process.env.PROBE_WAIT_MS || 240_000);
const PDF_WAIT = Number(process.env.PROBE_PDF_WAIT_MS || 300_000);

function readSecret() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* env */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}
function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const pl = b64u(JSON.stringify({
    deviceId: 'probe-b5293', userId: 'probe-b5293',
    grants: [{ module: 'mingli', expiresAt: Date.now() + 3_600_000 }, { module: 'fengshui', expiresAt: Date.now() + 3_600_000 }],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5293] 拿不到 license.jwtSecret'); process.exit(3); }
const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1680, height: 1100 }, acceptDownloads: true });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5293', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5293' }));
  }, { t: signToken(secret) });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  const btn = page.locator('#calculate_btn');
  let ready = false;
  for (let i = 0; i < 40; i += 1) { if (await btn.count()) { ready = true; break; } await page.waitForTimeout(1000); }
  if (!ready) { console.error('[b5293] 找不到 #calculate_btn'); process.exit(3); }
  await btn.first().evaluate((el) => el.click());
  const t0 = Date.now();
  while (Date.now() - t0 < WAIT) {
    const busy = await page.evaluate(() => document.querySelector('#calculate_btn')?.disabled ?? false);
    if (!busy) break;
    await page.waitForTimeout(1500);
  }

  const nav = page.getByText('导出报告', { exact: true }).first();
  if (!(await nav.count())) { console.error('[b5293] 找不到「导出报告」'); process.exit(3); }
  await nav.evaluate((n) => n.click());
  await page.waitForTimeout(2500);

  /**
   * B5313 —— **选项 B 的实测**：勾上「事件应期」再导出，量页数/体积/耗时增量。
   * 不改变默认（ml_events 仍 opt-in），只把"如果打开会怎样"变成数据。
   */
  const includeEvents = process.env.PROBE_INCLUDE_EVENTS === '1';
  if (includeEvents) {
    const evLabel = page.getByText('事件应期与多系印证', { exact: false }).first();
    if (await evLabel.count()) {
      await evLabel.click().catch(() => {});
      await page.waitForTimeout(800);
    }
  }

  const bodyText = await page.evaluate(() => (document.querySelector('main')?.innerText || '').replace(/\s+/g, ' '));
  const estM = /预估\s*(\d+)\s*页/.exec(bodyText);
  const secM = /导出章节（\s*(\d+)\s*\/\s*(\d+)\s*）/.exec(bodyText);
  const estimated = estM ? Number(estM[1]) : null;
  const selected = secM ? Number(secM[1]) : null;

  fs.mkdirSync(path.dirname(PDF), { recursive: true });
  const dlPromise = page.waitForEvent('download', { timeout: PDF_WAIT });
  const clickPromise = page.getByRole('button', { name: /导出\s*PDF/ }).first().click();
  await clickPromise;
  const download = await dlPromise;
  await download.saveAs(PDF);
  const bytes = fs.readFileSync(PDF);
  const pdfText = bytes.toString('latin1');
  const pageCount = (pdfText.match(/\/Type\s*\/Page(?!s)\b/g) ?? []).length;
  const countM = /\/Count\s+(\d+)/.exec(pdfText);
  /**
   * B5298 —— **体积来源拆分**：PDF 是"整页位图"还是"文字"？
   * 数 `/Subtype /Image` 的个数，并累加其后 `/DCTDecode` 流的字节（jsPDF 用 JPEG）。
   * 这是"13.86MB 该不该优化、能不能矢量"的判据，不靠猜。
   */
  let imageCount = 0;
  let imageBytes = 0;
  // 每个 JPEG：/DCTDecode 之后是 stream…endstream（不写复杂正则，避免转义炸裂）
  let idx = pdfText.indexOf('/DCTDecode');
  while (idx >= 0) {
    const s1 = pdfText.indexOf('stream', idx);
    if (s1 < 0) break;
    const start = s1 + 'stream'.length;
    const stop = pdfText.indexOf('endstream', start);
    if (stop > start) { imageCount += 1; imageBytes += stop - start; }
    idx = pdfText.indexOf('/DCTDecode', idx + 1);
  }
  const imageShare = bytes.length > 0 ? imageBytes / bytes.length : 0;

  /**
   * B5299 —— **三格式内容一致性**：HTML / WORD / PDF 都来自同一个 `buildSelfContainedHtml`。
   * 这里把 HTML 与 WORD 也真下载下来，对拍：章节标题、目录摘要条数、封面、WORD 的 MSO 头与 BOM。
   * （PDF 是位图，只能对页数；文字层一致性由 HTML/WORD 这一对保证。）
   */
  const HTML_PATH = 'docs/evidence/_tmp_b5293_report.html';
  const DOC_PATH = 'docs/evidence/_tmp_b5293_report.doc';
  const grab = async (btnName, savePath) => {
    const dl = page.waitForEvent('download', { timeout: 120_000 });
    await page.getByRole('button', { name: btnName }).first().click();
    const d = await dl;
    await d.saveAs(savePath);
    return fs.readFileSync(savePath, 'utf8');
  };
  const htmlText = await grab(/导出\s*HTML/, HTML_PATH);
  const docText = await grab(/导出\s*WORD/, DOC_PATH);
  const TITLES = ['八字命盘', '紫微斗数命盘', '七政四余星盘', '三大神数', '奇门遁甲', '六爻纳甲', '神煞体系', '综合结论'];
  const countOf = (s, needle) => s.split(needle).length - 1;
  /**
   * B5316 —— 矢量打印入口：真点一次，弹窗内容必须含章节标题与目录。
   * （headless 下 window.print 是 no-op；只验"打开的是一份完整自包含 HTML"）
   */
  let vectorPrintOk = false;
  let vectorPrintLen = 0;
  const popupP = page.waitForEvent('popup', { timeout: 30_000 }).catch(() => null);
  const vectorBtn = page.getByRole('button', { name: /打印（矢量/ }).first();
  if (await vectorBtn.count()) {
    await vectorBtn.click().catch(() => {});
    const popup = await popupP;
    if (popup) {
      await popup.waitForLoadState('domcontentloaded').catch(() => {});
      const t = await popup.evaluate(() => document.body?.innerText || '').catch(() => '');
      vectorPrintLen = t.length;
      vectorPrintOk = t.includes('八字命盘') && t.includes('目录');
      await popup.close().catch(() => {});
    }
  }

  const parity = {
    titlesInHtml: TITLES.filter((t) => htmlText.includes(t)),
    titlesInDoc: TITLES.filter((t) => docText.includes(t)),
    htmlTocDesc: countOf(htmlText, 'class="toc-desc"'),
    docTocDesc: countOf(docText, 'class="toc-desc"'),
    htmlHasCover: htmlText.includes('class="cover"'),
    docHasCover: docText.includes('class="cover"'),
    wordHasMSO: docText.includes('xmlns:o="urn:schemas-microsoft-com:office:office"'),
    wordHasBOM: docText.charCodeAt(0) === 0xfeff,
    htmlBytes: Buffer.byteLength(htmlText, 'utf8'),
    docBytes: Buffer.byteLength(docText, 'utf8'),
  };

  const out = {
    at: new Date().toISOString(),
    includedEvents: includeEvents,
    estimatedPages: estimated,
    parity,
    selectedSections: selected,
    pdfBytes: bytes.length,
    pageCount,
    pdfCountField: countM ? Number(countM[1]) : null,
    imageCount,
    imageBytes,
    imageShare: Math.round(imageShare * 1000) / 1000,
    pageErrors: pageErrors.length,
  };
  fs.writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');
  // B5313：目录条数随所选章节变化（默认 21；勾选事件应期 22）
  const expectedToc = selected ?? 0;
  const parityOk = parity.titlesInHtml.length === TITLES.length
    && parity.titlesInDoc.length === TITLES.length
    && parity.htmlTocDesc === expectedToc && parity.docTocDesc === expectedToc
    && parity.htmlHasCover && parity.docHasCover
    && parity.wordHasMSO && parity.wordHasBOM;
  const ok = pageCount > 0 && bytes.length > 10_000 && pageErrors.length === 0 && parityOk && vectorPrintOk;
  console.log(`PROBE_ASSERT ${ok ? 'ok' : 'fail'} [b5293] 预估=${estimated}页 章节=${selected} `
    + `PDF=${(bytes.length / 1024 / 1024).toFixed(2)}MB 实际页数=${pageCount}（/Count=${out.pdfCountField}）`
    + ` 图片=${imageCount}张/${(imageBytes / 1024 / 1024).toFixed(2)}MB(${Math.round(imageShare * 100)}%)`
    + ` 矢量打印=${vectorPrintOk ? `${vectorPrintLen}字` : 'fail'}`
    + ` 三格式=${parityOk ? 'ok' : `fail(html ${parity.titlesInHtml.length}/8, doc ${parity.titlesInDoc.length}/8, toc ${parity.htmlTocDesc}/${parity.docTocDesc}, MSO ${parity.wordHasMSO}, BOM ${parity.wordHasBOM})`}`
    + ` pageErrors=${pageErrors.length}`);
  process.exit(ok ? 0 : 2);
} finally {
  await browser.close();
}
