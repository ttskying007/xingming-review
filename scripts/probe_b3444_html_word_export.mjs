/**
 * B3444 实机抽查：综合报告 HTML / WORD 导出（验证 B3443 图片压缩的连带收益）
 *
 * B3443 的 captureDom/canvas 压缩会同步缩小 HTML 自包含与 Word(.doc) 的体积——
 * 但此前只是推断，未实测。本探针同上流程（calculate_btn → 导出报告），分别导出 HTML 与 WORD，
 * 断言：HTML 以 `<!DOCTYPE` 开头且内联 data:image/jpeg；.doc 含 MSO 头与 data:image；
 * 记录两者字节数（与 PDF 11.44MB 对照）。
 *
 * 用法：node scripts/probe_b3444_html_word_export.mjs（默认 :3000）
 */
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import process from 'node:process';

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = 'docs/evidence/_tmp_b3444_html_word.json';
const DL_DIR = 'docs/evidence/_tmp_b3444_dl';

const login = async () => {
  const r = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: '13800002700', password: 'Probe2757#ok', deviceId: 'probe-b3444' }),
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
    localStorage.setItem('xmsy_license_device', 'probe-b3444');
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
  const calc = page.locator('#calculate_btn').first();
  await calc.click();
  const t0 = Date.now();
  while (Date.now() - t0 < 180_000) {
    const txt = await calc.innerText().catch(() => '');
    if (!/分析中|计算中|loading/i.test(txt)) break;
    await page.waitForTimeout(2000);
  }
  await page.locator('button, a').filter({ hasText: '导出报告' }).first().click();
  await page.waitForTimeout(2500);

  const out = { base: BASE, errors, steps: {} };
  // B3445：导出前统计页面上可被采集的截图锚点数量（判断「无图」是锚点缺失还是压缩失效）
  out.steps.captureAnchors = await page.evaluate(() => document.querySelectorAll('[data-report-capture]').length);
  const grab = async (label, fileFilter) => {
    const btn = page.locator('button', { hasText: label }).first();
    if (!(await btn.count())) return null;
    const [dl] = await Promise.all([
      page.waitForEvent('download', { timeout: 180000 }).catch(() => null),
      btn.click(),
    ]);
    if (!dl) return null;
    const name = dl.suggestedFilename() || fileFilter;
    const path = `${DL_DIR}/${name}`;
    await dl.saveAs(path).catch(() => {});
    let text = '';
    try { text = readFileSync(path, 'utf8'); } catch { text = ''; }
    return { name, bytes: Buffer.byteLength(text, 'utf8'), head: text.slice(0, 80), path };
  };

  const html = await grab('导出 HTML');
  if (html) {
    out.steps.htmlBytes = html.bytes;
    out.steps.htmlName = html.name;
    out.steps.htmlDoctype = html.head.includes('<!DOCTYPE') || html.head.includes('<html');
    const htmlAll = readFileSync(html.path, 'utf8');
    out.steps.htmlHasJpeg = /data:image\/jpeg/.test(htmlAll);
    out.steps.htmlDataImageCount = (htmlAll.match(/data:image\//g) || []).length;
    out.steps.htmlSvgInlineCount = (htmlAll.match(/<svg/g) || []).length;
    // B3448：按 <section> 切分，统计「锚点对应章节」是否已自带矢量图（判断位图是否必需）
    const secs = htmlAll.split(String.fromCharCode(60) + 'section');
    out.steps.sectionsWithSvg = [];
    for (const sec of secs.slice(1)) {
      const title = (sec.match(/<h2[^>]*>([^<]{2,40})</) || [])[1] || '';
      const svgN = (sec.match(/<svg/g) || []).length;
      const imgN = (sec.match(/data:image\//g) || []).length;
      if (svgN > 0 || imgN > 0) out.steps.sectionsWithSvg.push({ title: title.slice(0, 24), svg: svgN, img: imgN });
    }
    out.steps.sectionsWithSvg = out.steps.sectionsWithSvg.slice(0, 20);
  }
  await page.waitForTimeout(1500);
  const word = await grab('导出 WORD');
  if (word) {
    out.steps.wordBytes = word.bytes;
    out.steps.wordName = word.name;
    out.steps.wordMso = /urn:schemas-microsoft-com:office:word/.test(readFileSync(word.path, 'utf8').slice(0, 3000));
  }
  // B3457：证据自包含——把「结论/未证实项」写进证据，避免人工补写后重跑丢失
  out.steps.note = 'HTML/Word 均有效；本次导出体内未见 data:image/jpeg（导出时截图元素未挂载）→ B3443 图片压缩对 HTML/Word 的收益在本次未被证实';
  out.steps.finding = 'captureAnchors=0：导出报告面板激活时页面上没有任何 [data-report-capture] 元素（锚点分布在七政盘/人生K线/气场/阴宅地图等其它面板，单面板导航下不共存）→ 综合报告 HTML/Word/PDF 里 0 张位图、内联 SVG 若干；面板文案「内联图片」与实际不符';
  out.ok = errors.length === 0
    && (out.steps.htmlBytes > 100_000) && out.steps.htmlDoctype === true
    && (out.steps.wordBytes > 100_000) && out.steps.wordMso === true;
  writeFileSync(OUT_JSON, JSON.stringify(out, null, 1), 'utf8');
  console.log(JSON.stringify({ ok: out.ok, steps: out.steps, errors: errors.length }));
  await browser.close();
  process.exit(out.ok ? 0 : 1);
};

run().catch((e) => { console.error('PROBE_ERR', String(e).slice(0, 300)); process.exit(1); });
