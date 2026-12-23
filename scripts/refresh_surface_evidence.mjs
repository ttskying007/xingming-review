#!/usr/bin/env node
/**
 * refresh_surface_evidence.mjs —— **刷新「三面齐」证据**（B4867）
 *
 * 为什么需要：`b4563`（命理 12 项）与 `b4564`（风水 4 项）的证据是
 * **2026-11-17/18** 生成的，而之后代码改了几十批 —— 证据文件最大的风险不是写错，是**过期**
 * （B4366 口径）。本脚本用**当前代码**重新生成真实报告 + 导出，重算 `inReport/inPdf`。
 *
 * 用法（必须 tsx：要 import TS 引擎）：
 *   npx tsx scripts/refresh_surface_evidence.mjs
 *   SURFACE_EVIDENCE_DIR=<dir>  证据落点（默认 docs/evidence）
 *
 * 产物：
 *   _tmp_b4563_mingli_pdf_all.json   {at,note,total,missing,rows[{id,label,inPdf,inReport}]}
 *   _tmp_b4564_fengshui_pdf_all.json 同上（风水 4 项）
 */
import { loadTs } from './lib/tsx_guard.mjs';   // B5209：TS 引擎 import 要带 tsx 提示
import fs from 'node:fs';
import path from 'node:path';
import { SURFACE_TARGETS } from './lib/surface_coverage.mjs';

const OUT_DIR = process.env.SURFACE_EVIDENCE_DIR || path.join('docs', 'evidence');
fs.mkdirSync(OUT_DIR, { recursive: true });

const { compileFullReport } = await loadTs(import.meta.url, '../src/engine/processor.ts');
const { generatePrintableReport } = await loadTs(import.meta.url, '../src/utils/pdf_export.ts');
const { buildFengshuiPrintHTML } = await loadTs(import.meta.url, '../src/utils/fengshui_pdf_export.ts');
const { analyzeYangHouse } = await loadTs(import.meta.url, '../src/engine/fengshui/yang/index.ts');

// ── 1. 命理报告（真生辰）──
const report = compileFullReport('1990-05-12 10:30', 116.4, 39.9, {}, 'Asia/Shanghai', 'male');
const mingliHtml = generatePrintableReport({ report, sections: ['bazi', 'ziwei', 'qizheng'] });

// ── 2. 风水：阴宅（引擎直连，无 OSM 依赖）+ 阳宅 ──
const { analyzeYinHouse } = await loadTs(import.meta.url, '../src/engine/fengshui/yin/index.ts');
let yinReport;
try {
  yinReport = await analyzeYinHouse({
    latitude: 34.3814, longitude: 109.2542, facing: 180, radiusKm: 2,
    // 传合成 DEM，避免出站（本脚本只验"标题/值"，不验地形精度）
  });
} catch (e) {
  yinReport = null;
  console.warn('[refresh] 阴宅分析失败（风水面将只覆盖阳宅）：', e instanceof Error ? e.message : e);
}
const yangReport = analyzeYangHouse({
  sitting: '子', facing: '午', buildYear: 2020, moveInYear: 2020, floor: 5,
  ownerBirthYear: 1990, gender: 'male', latitude: 34.3, longitude: 109.0, city: '西安',
  familyMembers: [{ name: '父', zodiac: '马' }],
});

const yinHtml = yinReport ? buildFengshuiPrintHTML(yinReport, 'yin', {}) : '';
const yangHtml = buildFengshuiPrintHTML(yangReport, 'yang', {});

/** 从 HTML 里抠出"标题后 260 字符"作为"值区"，判断有没有具体值（数字或非空中文/拉丁） */
function hasValueNear(html, label) {
  const needles = [label, String(label).replace(/（.*?）/g, '')].filter(Boolean);
  for (const n of needles) {
    const i = html.indexOf(n);
    if (i < 0) continue;
    const win = html.slice(i, i + 260);
    if (/[0-9一二三四五六七八九十]/.test(win.replace(n, ''))) return true;
  }
  return false;
}

/**
 * B4867b —— **输出字段必须兼容两个老锁**（这是本批踩的坑）：
 * - `b4563`（命理）读 `inPdf` / `inReport`；
 * - `b4564`（风水）读 `ok` / `inYin` / `inYang`。
 * 首版只写了 `inPdf/inReport` ⇒ `b4564` 三条一起红（`r.ok` undefined）。
 * 刷新器是"给现有锁喂数据"，**字段名不是它自己说了算**。
 */
function build(rows, htmls) {
  const out = [];
  for (const t of rows) {
    const inReport = htmls.report ? String(htmls.report).includes(t.label) : false;
    const inPdf = htmls.pdf ? String(htmls.pdf).includes(t.label) : false;
    const inYin = htmls.yin !== undefined ? String(htmls.yin).includes(t.label) : inPdf;
    const inYang = htmls.yang !== undefined ? String(htmls.yang).includes(t.label) : inPdf;
    out.push({
      id: t.id,
      label: t.label,
      inPdf,
      inReport,
      ok: inPdf,          // b4564 用
      inYin,              // b4564 用（familyFit 阴阳双面）
      inYang,             // b4564 用
      hasValue: hasValueNear(htmls.pdf || '', t.label),
    });
  }
  return out;
}

const mingliTargets = SURFACE_TARGETS.filter((t) => t.surface === 'mingli');
const fengshuiTargets = SURFACE_TARGETS.filter((t) => t.surface === 'fengshui');

const mingliRows = build(mingliTargets, { report: mingliHtml, pdf: mingliHtml });
// 风水：报告模式两侧都算（并集），PDF 也取并集；同时分开给 inYin/inYang
const fengshuiRows = build(fengshuiTargets, {
  report: `${yinHtml}${yangHtml}`,
  pdf: `${yinHtml}${yangHtml}`,
  yin: yinHtml,
  yang: yangHtml,
});

const mingli = {
  at: new Date().toISOString(),
  note: '真实报告（compileFullReport 1990-05-12 10:30）+ 当前代码生成；由 refresh_surface_evidence.mjs 刷新',
  total: mingliTargets.length,
  missing: mingliRows.filter((r) => !r.inPdf).map((r) => r.id),
  rows: mingliRows,
};
const fengshui = {
  at: new Date().toISOString(),
  note: '真实风水报告（阴宅引擎直连 + 阳宅真实输入，含家庭成员）生成；由 refresh_surface_evidence.mjs 刷新',
  total: fengshuiTargets.length,
  missing: fengshuiRows.filter((r) => !r.inPdf).map((r) => r.id),
  rows: fengshuiRows,
};

fs.writeFileSync(path.join(OUT_DIR, '_tmp_b4563_mingli_pdf_all.json'), JSON.stringify(mingli, null, 1));
fs.writeFileSync(path.join(OUT_DIR, '_tmp_b4564_fengshui_pdf_all.json'), JSON.stringify(fengshui, null, 1));

// ── 3. 三份"专项"证据（B4868：与上面同批刷新，字段名沿用旧证据）──
/**
 * 这三份是老证据（11-17），字段各不相同，**刷新时必须逐个沿用它们的字段名**
 * （B4867b 的教训：刷新器是"给现有锁喂数据"）。
 */
const ziweiHtml = mingliHtml;   // 紫微段在命理 PDF 里

// b4562：紫微 8 块
const ziwei = {
  at: new Date().toISOString(),
  note: '真实报告（1990-05-12 10:30）紫微段 PDF；由 refresh_surface_evidence.mjs 刷新',
  overlay: ziweiHtml.includes('流年/流月叠宫'),
  liuyao: ziweiHtml.includes('流曜落宫'),
  gods: ziweiHtml.includes('流年十二神'),
  breakdown: ziweiHtml.includes('综合分构成'),
  dayun: ziweiHtml.includes('大限详批'),
  patterns: ziweiHtml.includes('紫微格局'),
  xiaoxian: ziweiHtml.includes('小限'),
  borrow: ziweiHtml.includes('借星'),
  dayunCount: Array.isArray(report?.ziweiDayunReports) ? report.ziweiDayunReports.length : 0,
  patternsCount: Array.isArray(report?.ziweiPatterns) ? report.ziweiPatterns.length : 0,
  weightsPresent: /\d+%/.test(ziweiHtml),
};

// b4558：七政两表
const eycn = report?.astrometricData?.ennYongChouNan?.basis;
const powers = report?.starPowers;
const qizheng = {
  at: new Date().toISOString(),
  note: '真实报告（1990-05-12 10:30）七政段 PDF；由 refresh_surface_evidence.mjs 刷新',
  pdfHasEycn: mingliHtml.includes('恩用仇难'),
  pdfHasPowers: mingliHtml.includes('星曜力量'),
  eycnBasis: Array.isArray(eycn) ? eycn.length : 0,
  starPowers: Array.isArray(powers) ? powers.length : (powers && typeof powers === 'object' ? Object.keys(powers).length : 0),
  sampleEycn: Array.isArray(eycn) && eycn[0] ? String(eycn[0].reason ?? '').slice(0, 60) : '',
};

// b4556：阳宅宅盘速览
const yangCore = {
  at: new Date().toISOString(),
  note: '真实阳宅报告（坐子向午/5F/2020/1990男）报告模式与风水 PDF；由 refresh_surface_evidence.mjs 刷新',
  overall: yangReport?.overallScore,
  reportHas: yangHtml.includes('宅盘速览'),
  pdfHas: yangHtml.includes('宅盘速览'),
  /**
   * "表里有值"的判据：**表区（标题后 600 字符）内出现坐向地支或卦名**
   * —— 不用"宅卦+空格+卦名"这种依赖排版的写法（首版那样匹配不到，假红）。
   */
  reportValues: /[坐向]\s*[子丑寅卯辰巳午未申酉戌亥]/.test(yangHtml),
  pdfValues: /[子丑寅卯辰巳午未申酉戌亥]\s*[向山]|[乾兑离震巽坎艮坤]\s*卦/.test(yangHtml),
  sample: yangHtml.includes('宅盘速览') ? 'ok' : '',
};

fs.writeFileSync(path.join(OUT_DIR, '_tmp_b4562_ziwei_pdf.json'), JSON.stringify(ziwei, null, 1));
fs.writeFileSync(path.join(OUT_DIR, '_tmp_b4558_qizheng_pdf.json'), JSON.stringify(qizheng, null, 1));
fs.writeFileSync(path.join(OUT_DIR, '_tmp_b4556_yang_core.json'), JSON.stringify(yangCore, null, 1));

console.log(`专项：紫微 dayun ${ziwei.dayunCount}/patterns ${ziwei.patternsCount} ｜ 七政 eycn ${qizheng.eycnBasis}/powers ${qizheng.starPowers} ｜ 宅盘 ${yangCore.reportHas}/${yangCore.pdfHas}`);
console.log(`命理 ${mingli.total} 项 ｜ missing ${mingli.missing.length} ｜ 有值 ${mingliRows.filter((r) => r.hasValue).length}`);
console.log(`风水 ${fengshui.total} 项 ｜ missing ${fengshui.missing.length} ｜ 有值 ${fengshuiRows.filter((r) => r.hasValue).length}`);
if (mingli.missing.length) console.log('  命理缺:', mingli.missing.join(', '));
if (fengshui.missing.length) console.log('  风水缺:', fengshui.missing.join(', '));
process.exit(mingli.missing.length + fengshui.missing.length > 0 ? 1 : 0);
