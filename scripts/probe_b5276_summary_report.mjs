#!/usr/bin/env node
/**
 * **B5276 —— 「综合报告」新版内容/布局/导出样式的真机判据**
 *
 * 由来（用户反馈）：「报告内容优化一下，布局，面板，内容，把我们改的许多内容加进去，
 * 要详细、要全面、便于导出观看」。B5275 在 `SummaryReportPanel` 里补了 6 块体系 + 目录 +
 * 打印前展开 + 纸面样式；`smoke_prod` 只能证明"面板能渲染、要素齐全"，看不见这 6 块是否真的上屏，
 * 也看不见打印媒体下的样式有没有生效。
 *
 * 本探针（真浏览器，生产 dist）：
 *   ① 跑一次分析 → 打开「综合报告」；
 *   ② 断言 6 个新增面板标题 + 12 项目录 + 报告编号/完整度抬头；
 *   ③ 折叠/展开：点「全部收起」后新增块正文消失，点「全部展开」后回来；
 *   ④ `emulateMedia('print')` 后读 **computed style**：
 *      `.summary-report` 变白底深字；`.report-print-card` 的 break-before 生效；
 *   ⑤ pageErrors = 0。
 *
 * 用法：`PROBE_BASE=http://127.0.0.1:3201 node scripts/probe_b5276_summary_report.mjs`
 * 输出：`docs/evidence/_tmp_b5276_summary_report.json` + 一行 PROBE_ASSERT
 * 退出码：0 通过；2 断言失败；3 环境不可用。
 */
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { createHmac } from 'node:crypto';
import { findLeaks } from './lib/export_text_leaks.mjs';   // B5578：泄漏 token 单源

const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
const EXEC = process.env.CHROME_PATH || 'C:/Users/lei/AppData/Local/ms-playwright/chromium-1208/chrome-win64/chrome.exe';
const OUT = process.env.PROBE_OUT || 'docs/evidence/_tmp_b5276_summary_report.json';
const WAIT = Number(process.env.PROBE_WAIT_MS || 240_000);

const REQUIRED_SECTIONS = [
  '七政四余（星曜落宫 · 限运神煞 · 近十年流年）',
  '三大神数（铁板 · 邵子 · 皇极）',
  '大定数（元会运世 · 九域 · 流年 · 混天六亲）',
  '奇门遁甲 · 六爻纳甲',
  '六亲 · 神煞 · 格局',
  '数据可信度 · 推演口径 · 报告闸门',
];

/**
 * **B5276b —— 「面板在了」≠「面板里有数」。**
 * 这些是各块内部的**数据区标题**：它们只有在引擎真的产出该体系时才会渲染
 * （缺数据时走 `<Missing>` 分支）。所以「标题在」= 该体系这一段真的上屏。
 */
const DATA_MARKERS = [
  '星曜落宫', '限运神煞', '太玄数', '元会运世四宫卦', '时家盘', '六爻纳甲', '六亲深化', '体系产出完整性',
  // B5284：大定页补的四块（真实报告里都有数据）
  '四柱取数', '四宫拱照', '全周期流年', '装神煞',
  // B5285：七政页补的四块（真实报告里都有）
  '恩用仇难', '星曜力量', '星曜会合', '太阴边界敏感性',
  // B5290：大运卡的起运/交运 + 十步排布
  '交运时间', '大运排布',
];

function readSecret() {
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'server', 'data', 'config.json'), 'utf8'));
    if (cfg?.license?.jwtSecret) return String(cfg.license.jwtSecret);
  } catch { /* 落到环境变量 */ }
  return process.env.LICENSE_SECRET ? String(process.env.LICENSE_SECRET) : '';
}
function signToken(secret) {
  const b64u = (b) => Buffer.from(b).toString('base64url');
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const pl = b64u(JSON.stringify({
    deviceId: 'probe-b5276', userId: 'probe-b5276',
    grants: [
      { module: 'mingli', expiresAt: Date.now() + 3_600_000 },
      { module: 'fengshui', expiresAt: Date.now() + 3_600_000 },
    ],
    iat: now, exp: now + 3600,
  }));
  return `${h}.${pl}.${b64u(createHmac('sha256', secret).update(`${h}.${pl}`).digest())}`;
}

const secret = readSecret();
if (!secret) { console.error('[b5276] 拿不到 license.jwtSecret'); process.exit(3); }
const token = signToken(secret);

const browser = await chromium.launch({ executablePath: EXEC, headless: true });
try {
  const ctx = await browser.newContext({ extraHTTPHeaders: { 'x-probe': '1' }, viewport: { width: 1680, height: 1100 } });
  await ctx.addInitScript(({ t }) => {
    localStorage.setItem('xmsy_license_token', t);
    localStorage.setItem('xmsy_license_user', JSON.stringify({ userId: 'probe-b5276', name: 'probe' }));
    localStorage.setItem('xmsy_license_device', JSON.stringify({ id: 'probe-b5276' }));
  }, { t: token });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));

  await page.goto(BASE, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  await page.waitForTimeout(4000);
  for (const t of ['我知道了', '知道了', '关闭']) {
    const b = page.getByRole('button', { name: t });
    if (await b.count()) { await b.first().click().catch(() => {}); break; }
  }

  // ① 跑一次分析（与 probe_b5247 同配方）
  const btn = page.locator('#calculate_btn');
  let ready = false;
  for (let i = 0; i < 40; i += 1) { if (await btn.count()) { ready = true; break; } await page.waitForTimeout(1000); }
  if (!ready) { console.error('[b5276] 找不到 #calculate_btn'); process.exit(3); }
  await btn.first().evaluate((el) => el.click());
  const t0 = Date.now();
  while (Date.now() - t0 < WAIT) {
    const busy = await page.evaluate(() => document.querySelector('#calculate_btn')?.disabled ?? false);
    if (!busy) break;
    await page.waitForTimeout(1500);
  }

  // ② 打开「综合报告」
  const nav = page.getByText('综合报告', { exact: true }).first();
  if (!(await nav.count())) { console.error('[b5276] 左侧找不到「综合报告」'); process.exit(3); }
  await nav.evaluate((n) => n.click());
  await page.waitForTimeout(2500);

  const read = () => page.evaluate(() => {
    const main = document.querySelector('main') ?? document.body;
    const root = document.querySelector('.summary-report');
    return {
      text: (main.innerText || '').replace(/\s+/g, ' ').trim(),
      hasRoot: Boolean(root),
      tocCount: root ? root.querySelectorAll('nav[aria-label="报告目录"] button').length : 0,
      tables: root ? root.querySelectorAll('table').length : 0,
      printCards: root ? root.querySelectorAll('.report-print-card').length : 0,
    };
  });

  const normal = await read();
  // B5300：真展开一次「事件应期」，验按需加载真的出内容（首次约 8s）
  const eventsHeader = page.locator('.summary-report #summary-events-header');
  let eventsLoaded = false;
  let eventsTextLen = 0;
  if (await eventsHeader.count()) {
    await eventsHeader.click().catch(() => {});
    const te = Date.now();
    while (Date.now() - te < 90_000) {
      const len = await page.evaluate(() => (document.querySelector('.summary-report .report-events-body')?.textContent || '').length);
      if (len > 200) { eventsLoaded = true; eventsTextLen = len; break; }
      await page.waitForTimeout(1000);
    }
  }
  const eventsVisibility = await page.evaluate(() => {
    const card = document.querySelector('.summary-report #summary-events');
    return {
      exists: Boolean(card),
      screenDisplay: card ? getComputedStyle(card).display : 'missing',
      title: card ? (card.textContent || '').includes('事件应期与多系印证') : false,
    };
  });
  const screenCoverDisplay = await page.evaluate(() => {
    const cover = document.querySelector('.summary-report .report-print-cover');
    return cover ? getComputedStyle(cover).display : 'missing';
  });
  // B5325：正文里出现 undefined / NaN / [object Object] 一律是显示缺陷（不是文案）
  // B5578：判据只有一份（`scripts/lib/export_text_leaks.mjs`）——屏幕探针与导出闸门必须同口径
  const badTokens = Object.keys(findLeaks(normal.text).hits);
  // B5326：紫微概要的「命宫 star(0)」= 把地支索引当宫名
  const numericPalaceLeak = /命宫.{0,40}\(\d{1,2}\)/.test(normal.text);
  const missingSections = REQUIRED_SECTIONS.filter((t) => !normal.text.includes(t));
  const missingDataMarkers = DATA_MARKERS.filter((t) => !normal.text.includes(t));
  const notProduced = (normal.text.match(/本次未产出/g) ?? []).length;
  /**
   * **B5277 —— 0 基下标 / 机器时间不许直出**（同一页的「显示口径」检查）。
   *  - `shiYao/yingYao` 是 0–5 下标，直出会写「第 0 爻」；
   *  - `yongshenPalace` 是 0–8 下标，直出会写「用神宫 0」；
   *  - `meta.generatedTime` 是 ISO，直出会写「生成 2026-…T…Z」。
   */
  const displayLeaks = [];
  if (/第 0 爻/.test(normal.text)) displayLeaks.push('世应第0爻');
  if (/用神宫\s*0(?![0-9])/.test(normal.text)) displayLeaks.push('用神宫0');
  if (/生成 \d{4}-\d{2}-\d{2}T/.test(normal.text)) displayLeaks.push('ISO时间直出');
  // B5278：体系完整度必须与抬头同源 —— 恰好 9 个 chip，且不再混入「风水·」
  const systemChips = (normal.text.match(/·(?:已产出|本次未产出)/g) ?? []).length;
  if (/风水·/.test(normal.text)) displayLeaks.push('体系含风水');
  const hasHeader = normal.text.includes('报告编号') && /体系 \d+\/9/.test(normal.text);
  const hasExpandAll = normal.text.includes('全部展开') && normal.text.includes('全部收起');

  // ③ 折叠 / 展开
  const collapse = page.getByRole('button', { name: '全部收起' }).first();
  let collapseOk = false;
  let expandOk = false;
  if (await collapse.count()) {
    await collapse.click();
    await page.waitForTimeout(400);
    const collapsed = await read();
    collapseOk = collapsed.tables === 0;
    const expand = page.getByRole('button', { name: '全部展开' }).first();
    if (await expand.count()) {
      await expand.click();
      await page.waitForTimeout(500);
      const expanded = await read();
      expandOk = expanded.tables > 0;
    }
  }

  // ④ 打印媒体：computed style 必须真的变纸面配色 + 分页
  await page.emulateMedia({ media: 'print' });
  await page.waitForTimeout(300);
  const printStyle = await page.evaluate(() => {
    const root = document.querySelector('.summary-report');
    const card = document.querySelector('.summary-report .report-print-card');
    const cover = document.querySelector('.summary-report .report-print-cover');
    const toc = document.querySelector('.summary-report .report-print-toc');
    if (!root) return null;
    const rs = getComputedStyle(root);
    const cs = card ? getComputedStyle(card) : null;
    return {
      bg: rs.backgroundColor,
      color: rs.color,
      cardBreakBefore: cs ? (cs.breakBefore || cs.pageBreakBefore) : '',
      cardBorderColor: cs ? cs.borderTopColor : '',
      coverDisplay: cover ? getComputedStyle(cover).display : 'missing',
      tocDisplay: toc ? getComputedStyle(toc).display : 'missing',
      tocItems: toc ? toc.querySelectorAll('li').length : 0,
      tocHintCount: toc ? toc.querySelectorAll('.toc-hint').length : 0,
      eventsCardDisplayPrint: (() => {
        const c = document.querySelector('.summary-report #summary-events');
        return c ? getComputedStyle(c).display : 'missing';
      })(),
      coverHasId: cover ? /XMSY-/.test(cover.textContent || '') : false,
    };
  });
  await page.emulateMedia({ media: 'screen' });

  const isPaperBg = Boolean(printStyle && /^rgb\(255,\s*255,\s*255\)$|^rgba\(255,\s*255,\s*255/.test(printStyle.bg));
  const isDarkText = Boolean(printStyle && /^rgb\(17,\s*17,\s*17\)$/.test(printStyle.color));
  const hasPageBreak = Boolean(printStyle && /always|page/.test(String(printStyle.cardBreakBefore)));
  // B5279：封面/目录页屏幕必须隐藏、打印必须出现；目录 12 项且封面带报告编号
  const coverTocOk = Boolean(printStyle
    && screenCoverDisplay === 'none'
    && printStyle.coverDisplay === 'block'
    && printStyle.tocDisplay === 'block'
    && printStyle.tocItems === 12
    && printStyle.tocHintCount === 12
    && printStyle.eventsCardDisplayPrint === 'none'
    && eventsVisibility.exists && eventsVisibility.screenDisplay !== 'none' && eventsVisibility.title
    && eventsLoaded
    && printStyle.coverHasId);

  // B5305：报告模式（ReportLayout）的打印可读性（此前深底浅字，打印=白纸浅字）
  const reportModeBtn = page.getByRole('button', { name: /报告模式/ }).first();
  let layoutScreen = null;
  let layoutPrint = null;
  if (await reportModeBtn.count()) {
    await reportModeBtn.click().catch(() => {});
    await page.waitForSelector('.report-layout', { timeout: 30_000 }).catch(() => {});
    layoutScreen = await page.evaluate(() => {
      const r = document.querySelector('.report-layout');
      const h = r ? r.querySelector('header') : null;
      return r ? { exists: true, color: getComputedStyle(r).color, headerDisplay: h ? getComputedStyle(h).display : 'missing' } : { exists: false };
    });
    await page.emulateMedia({ media: 'print' });
    layoutPrint = await page.evaluate(() => {
      const r = document.querySelector('.report-layout');
      const secs = r ? Array.from(r.querySelectorAll('.report-print-section')) : [];
      const s = secs[0] ?? null;
      const s2 = secs[1] ?? null;
      const h = r ? r.querySelector('header') : null;
      return r ? {
        exists: true,
        color: getComputedStyle(r).color,
        bg: getComputedStyle(r).backgroundColor,
        headerDisplay: h ? getComputedStyle(h).display : 'missing',
        sectionBreak: s ? (getComputedStyle(s).breakBefore || getComputedStyle(s).pageBreakBefore) : 'missing',
        // 首节按设计不分页；第 2 节起必须分页
        sectionBreak2: s2 ? (getComputedStyle(s2).breakBefore || getComputedStyle(s2).pageBreakBefore) : 'missing',
        sectionCount: secs.length,
        // B5314：报告模式补齐大定/奇门六爻/六亲神煞/完整性
        badTokens: [...new Set((r.textContent || '').match(/undefined|NaN|\[object Object\]|Infinity/g) ?? [])],
        layoutTitles: [
          '大定数（元会运世 · 九域 · 流年 · 混天六亲）',
          '奇门遁甲 · 六爻纳甲',
          '六亲 · 神煞 · 格局',
          '数据可信度 · 推演口径 · 报告闸门',
        ].every((t) => (r.textContent || '').includes(t)),
      } : { exists: false };
    });
    await page.emulateMedia({ media: 'screen' });
  }
  const layoutPrintOk = Boolean(layoutScreen?.exists && layoutPrint?.exists
    && layoutPrint.bg === 'rgb(255, 255, 255)'
    && /^rgb\(17, 17, 17\)$/.test(String(layoutPrint.color))
    && layoutPrint.headerDisplay === 'none'
    && layoutPrint.sectionCount === 10
    && layoutPrint.layoutTitles
    && /always|page/.test(String(layoutPrint.sectionBreak2)));

  const checks = {
    sectionCount: REQUIRED_SECTIONS.length - missingSections.length,
    missingSections,
    dataMarkerCount: DATA_MARKERS.length - missingDataMarkers.length,
    missingDataMarkers,
    notProduced,
    systemChips,
    displayLeaks,
    tocCount: normal.tocCount,
    eventsVisibility,
    eventsLoaded,
    eventsTextLen,
    badTokens,
    numericPalaceLeak,
    layoutScreen,
    layoutPrint,
    layoutPrintOk,
    hasHeader,
    hasExpandAll,
    printCards: normal.printCards,
    collapseOk,
    expandOk,
    printStyle,
    isPaperBg,
    isDarkText,
    hasPageBreak,
    screenCoverDisplay,
    coverTocOk,
    pageErrors: pageErrors.length,
  };

  const ok = missingSections.length === 0
    && missingDataMarkers.length === 0
    && displayLeaks.length === 0
    && systemChips === 9
    && normal.tocCount === 13
    && hasHeader && hasExpandAll
    && collapseOk && expandOk
    && isPaperBg && isDarkText && hasPageBreak
    && layoutPrintOk
    && badTokens.length === 0
    && !numericPalaceLeak
    && (layoutPrint?.badTokens?.length ?? 0) === 0
    && pageErrors.length === 0;

  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, JSON.stringify({ at: new Date().toISOString(), base: BASE, checks }, null, 1), 'utf8');

  console.log(`PROBE_ASSERT ${ok ? 'ok' : 'fail'} [b5276] 新增面板=${checks.sectionCount}/${REQUIRED_SECTIONS.length}`
    + `${missingSections.length ? `（缺 ${missingSections.join('、')}）` : ''}`
    + ` 数据区=${checks.dataMarkerCount}/${DATA_MARKERS.length}${missingDataMarkers.length ? `（缺 ${missingDataMarkers.join('、')}）` : ''}`
    + ` 体系chip=${systemChips}/9 未产出标记=${notProduced} 显示泄漏=${displayLeaks.length ? displayLeaks.join('/') : '0'}`
    + ` 目录=${normal.tocCount}/13（打印目录 ${printStyle?.tocItems ?? 0}） 事件应期=${eventsLoaded ? `${eventsTextLen}字` : '未加载'} 抬头=${hasHeader ? '有' : '无'}`
    + ` 折叠=${collapseOk ? 'ok' : 'fail'}/展开=${expandOk ? 'ok' : 'fail'}`
    + ` 打印=${isPaperBg ? '白底' : printStyle?.bg || 'n/a'}/${isDarkText ? '深字' : printStyle?.color || 'n/a'}/${hasPageBreak ? '分页' : '无分页'}`
    + ` 封面目录=${coverTocOk ? 'ok(屏幕隐藏/打印12节目录)' : 'fail'}`
    + ` 坏token=${badTokens.length + (layoutPrint?.badTokens?.length ?? 0)}`
    + ` 宫名数字=${numericPalaceLeak ? 'LEAK' : '0'}`
    + ` 报告模式打印=${layoutPrintOk ? '白底深字/分页' : 'fail'}`
    + ` pageErrors=${pageErrors.length}`);
  process.exit(ok ? 0 : 2);
} finally {
  await browser.close();
}
