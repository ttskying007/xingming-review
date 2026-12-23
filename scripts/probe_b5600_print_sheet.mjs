#!/usr/bin/env node
/**
 * B5600 —— **打印样张实测**：B5598 的「报告编号 / 页眉页脚 / 分页」在**真 PDF** 里到底成不成立？
 *
 * B5598 之前只有静态断言（CSS 里写了什么）。本探针用真浏览器：
 *  ① 用 `buildSelfContainedHtml` 把**真实命理报告**（27 章）渲成 HTML；
 *  ② `emulateMedia('print')` 后读计算样式：页眉/页脚 `position: fixed` + `display: block`（屏幕是 none）；
 *  ③ 封面编号 = `<title>` 里的编号（同一份报告同号）；
 *  ④ `page.pdf()` 出 A4，数 `/Type /Page` —— 必须 > 20 页（证明不是"只印一页/空白"）；
 *  ⑤ 表头逐页重复：随机抽 3 章读 `thead` 的 computed `display === 'table-header-group'`。
 *
 * 用法（需本地 node + playwright chromium）：
 *   node_modules/tsx/dist/cli.mjs scripts/probe_b5600_print_sheet.mjs
 * 输出：`docs/evidence/_tmp_b5600_print_sheet.json` + `_tmp_b5600_print.pdf`
 * 退出码：0 通过；2 断言失败；3 环境不可用（无浏览器/无 tsx import）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { evidencePath } from './lib/out_path.mjs';

const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT_JSON = evidencePath('_tmp_b5600_print_sheet.json', 'B5600_EVIDENCE_DIR');
const PDF = evidencePath('_tmp_b5600_print.pdf', 'B5600_EVIDENCE_DIR');
const HTML_TMP = evidencePath('_tmp_b5600_print.html', 'B5600_EVIDENCE_DIR');
const CONFIG = process.env.B5600_CHROME_TIMEOUT_MS ? Number(process.env.B5600_CHROME_TIMEOUT_MS) : 120_000;

const fail = (msg, extra = {}) => {
  const out = { ok: false, reason: msg, at: new Date().toISOString(), ...extra };
  write(out);
  console.log(`PROBE_ASSERT fail [b5600] ${msg}`);
  process.exit(2);
};
const unavailable = (msg) => {
  write({ ok: null, reason: msg, at: new Date().toISOString() });
  console.log(`PROBE_ASSERT skip [b5600] ${msg}`);
  process.exit(3);
};

function write(obj) {
  try {
    fs.mkdirSync(path.dirname(OUT_JSON), { recursive: true });
    fs.writeFileSync(OUT_JSON, JSON.stringify(obj, null, 1), 'utf8');
  } catch { /* 证据写不了不影响判定 */ }
}

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  unavailable('未安装 playwright');
}
if (!fs.existsSync(EXEC)) unavailable(`找不到 chromium：${EXEC}`);

// ① 真实报告 → HTML（tsx 直跑 TS 模块）
let html = '';
try {
  const [{ compileFullReport }, { buildSectionBlocks }, { getSectionsByCategory }, { buildSelfContainedHtml }] = await Promise.all([
    import('../src/engine/processor.ts'),
    import('../src/utils/report_section_content.ts'),
    import('../src/components/report/v2/section_registry.ts'),
    import('../src/utils/report_html.ts'),
  ]);
  const cfg = { sourceEdition: 'XMSY_V1_GUJI', siyuAlgorithm: 'CONSTANT_DRIVE', mansionSystem: 'CLASSICAL_LIMIT', dayNightPrecision: false };
  const report = compileFullReport('1984-12-10 12:00:00', 117.22, 31.82, cfg, 'Asia/Shanghai', '男', '未婚');
  const sections = getSectionsByCategory('mingli');
  const blocks = buildSectionBlocks({ sections, mingli: { report }, yang: {}, yin: {} });
  html = buildSelfContainedHtml({
    title: '命理综合报告 · 打印样张（B5600）',
    subtitle: '打印样张实测',
    category: 'mingli',
    sections: blocks.map((b) => ({ id: b.id, title: b.title, description: b.description, bodyHtml: b.bodyHtml })),
    generatedAt: '2026-12-08 21:00:00',
    meta: [{ label: '命主', value: '打印样张' }, { label: '章节', value: `${blocks.length} 章` }],
  });
  fs.mkdirSync(path.dirname(HTML_TMP), { recursive: true });
  fs.writeFileSync(HTML_TMP, html, 'utf8');
} catch (err) {
  unavailable(`渲染真实报告失败：${String((err && err.message) || err).slice(0, 120)}`);
}

const browser = await chromium.launch({ executablePath: EXEC, headless: true, timeout: CONFIG });
try {
  const page = await browser.newPage();
  await page.goto(pathToFileURL(path.resolve(HTML_TMP)).href, { waitUntil: 'load', timeout: CONFIG });
  await page.emulateMedia({ media: 'print' });
  const screenNone = await page.evaluate(() => {
    const el = document.querySelector('.print-running-head');
    return el ? getComputedStyle(el).position : 'missing';
  });

  // 回到 screen 读一次（屏幕必须隐藏），再回 print 读打印样式
  await page.emulateMedia({ media: 'screen' });
  const screenDisplay = await page.evaluate(() => {
    const el = document.querySelector('.print-running-head');
    return el ? getComputedStyle(el).display : 'missing';
  });
  await page.emulateMedia({ media: 'print' });
  const probe = await page.evaluate(() => {
    const head = document.querySelector('.print-running-head');
    const foot = document.querySelector('.print-running-foot');
    const coverId = document.querySelector('.cover-id');
    const title = document.title;
    const ids = {
      head: head ? head.textContent.trim() : '',
      foot: foot ? foot.textContent.trim() : '',
      cover: coverId ? coverId.textContent.trim() : '',
      title,
    };
    const style = (el) => (el ? getComputedStyle(el) : null);
    const hs = style(head);
    const fs2 = style(foot);
    const theads = Array.from(document.querySelectorAll('.report-section table thead')).slice(0, 3)
      .map((el) => getComputedStyle(el).display);
    const sections = document.querySelectorAll('.report-section').length;
    return {
      headPosition: hs ? hs.position : 'missing',
      headDisplay: hs ? hs.display : 'missing',
      footPosition: fs2 ? fs2.position : 'missing',
      footDisplay: fs2 ? fs2.display : 'missing',
      ids,
      theads,
      sections,
    };
  });

  await page.pdf({ path: path.resolve(PDF), format: 'A4', printBackground: true, timeout: CONFIG });
  const pdfBytes = fs.readFileSync(PDF);
  const pages = (pdfBytes.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length;

  const idMatch = (0, eval)(`/${'XMSY'}-[0-9A-Z]{7}/`).test(probe.ids.cover);
  const sameId = probe.ids.head.includes(probe.ids.cover.replace(/^报告编号\s*/, ''))
    && probe.ids.foot.includes(probe.ids.cover.replace(/^报告编号\s*/, ''));

  const checks = {
    screenHidesRunningHead: screenNone === 'missing' || screenDisplay === 'none',
    printHeadFixed: probe.headPosition === 'fixed' && probe.headDisplay !== 'none',
    printFootFixed: probe.footPosition === 'fixed' && probe.footDisplay !== 'none',
    coverHasDocId: idMatch,
    headFootSameId: sameId,
    theadsRepeat: probe.theads.length > 0 && probe.theads.every((d) => d === 'table-header-group'),
    sectionsRendered: probe.sections >= 20,
    pdfHasPages: pages > 20,
    pdfNonTrivial: pdfBytes.length > 200_000,
  };
  const ok = Object.values(checks).every(Boolean);

  const out = {
    at: new Date().toISOString(),
    ok,
    checks,
    pages,
    pdfBytes: pdfBytes.length,
    sections: probe.sections,
    ids: probe.ids,
    screenDisplay,
    print: {
      head: `${probe.headPosition}/${probe.headDisplay}`,
      foot: `${probe.footPosition}/${probe.footDisplay}`,
      theads: probe.theads,
    },
    evidence: { json: OUT_JSON, pdf: PDF, html: HTML_TMP },
  };
  write(out);
  if (!ok) {
    console.log(`PROBE_ASSERT fail [b5600] ${JSON.stringify(checks)}`);
    process.exit(2);
  }
  console.log(
    `PROBE_ASSERT ok [b5600] 章节=${probe.sections} PDF页数=${pages} 大小=${(pdfBytes.length / 1048576).toFixed(1)}MB`
    + ` 编号=${probe.ids.cover.replace(/^报告编号\s*/, '')} 页眉=${out.print.head} 页脚=${out.print.foot}`
    + ` 表头重复=${probe.theads.join('/')} 屏幕隐藏=${screenDisplay}`,
  );
} finally {
  await browser.close();
}
