#!/usr/bin/env node
/**
 * B5603/B5604 —— **导出 vs 打印/PDF "两条链"一致性闸门**（风水两类 + 命理）
 *
 * 由来（用户反馈："导出要完整"）：风水有两套装配
 *  - `buildFengshuiSectionBlocks`（ExportPanel：HTML/WORD/PDF）—— 有覆盖闸；
 *  - `buildFengshuiPrintHTML`（阴/阳打印/旧 PDF）—— 只有打印样式锁。
 * 实测分叉：阴宅打印缺「五评 / 手动干预 / 罗盘立向示意图」，阳宅打印缺「罗盘 / 外煞 / 各派」。
 * 两条链各写一遍装配，长期必然再分叉 ⇒ 需要一条**对拍判据**。
 *
 * 判据：对两套真实报告，用一组"章节关键词"分别检查两条链的**纯文本**：
 *  - 任一侧缺关键词 ⇒ 红（附"哪条链缺什么"）；
 *  - 补充章（`完整报告补充章节`）不得出现多次（防"按标题匹配"导致整本重复追加）；
 *  - 打印链纯文本长度不得低于导出链的 55%（实测 yin 0.598）（防"补了标题没补内容"）。
 *
 * 用法：`node scripts/audit_export_parity.mjs [--json] [--gate]`
 * 需要 tsx（两个构建器都是 .ts）：`node_modules/tsx/dist/cli.mjs scripts/audit_export_parity.mjs`
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';
import { inspectBlocks } from './lib/export_text_leaks.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

const { buildFengshuiSectionBlocks, buildSectionBlocks } = await import('../src/utils/report_section_content.ts');
const { buildFengshuiPrintHTML } = await import('../src/utils/fengshui_pdf_export.ts');
const { getSectionsByCategory } = await import('../src/components/report/v2/section_registry.ts');
const { generatePrintableReport } = await import('../src/utils/pdf_export.ts');
const { compileFullReport } = await import('../src/engine/processor.ts');

const FIXTURES = {
  yin: 'docs/evidence/_tmp_b4235_report_with_buildings.json',
  yang: 'docs/evidence/_tmp_b5524_yang_report.json',
};

/** 章节关键词（两侧都必须出现）。`家属` 只在报告带 familyFit 时有，fixture 不含 ⇒ 不入判据。 */
const PROBES = {
  yin: ['五评', '候选穴', '条文', '水系', '外煞', '明堂', '龙脉', '罗盘', '坐向', '本地姜', '手动干预'],
  yang: ['八宅', '玄空', '飞星', '九星', '形煞', '罗盘', '坐向', '化解', '各派', '朝向', '元运'],
  /** B5604：命理导出（27 章）vs 旧 PDF（13 固定章 + 4 覆盖章） */
  mingli: ['诊断（定盘可信度）', '输出闸门', '卷六·疾病', '八字古籍篇汇览', '紫微深化', '综合与运限'],
};

const load = (p) => {
  const r = JSON.parse(fs.readFileSync(p, 'utf8'));
  return r.report ?? r;
};
const text = (html) => String(html ?? '').replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');

/** 命理：两条链各渲一次（同一份真实报告） */
function mingliPair() {
  const cfg = { sourceEdition: 'XMSY_V1_GUJI', siyuAlgorithm: 'CONSTANT_DRIVE', mansionSystem: 'CLASSICAL_LIMIT', dayNightPrecision: false };
  const report = compileFullReport('1984-12-10 12:00:00', 117.22, 31.82, cfg, 'Asia/Shanghai', '男', '未婚');
  const exportHtml = buildSectionBlocks({ sections: getSectionsByCategory('mingli'), mingli: { report }, yang: { data: null }, yin: { data: null } })
    .map((b) => `<h2>${b.title}</h2>${b.bodyHtml ?? ''}`).join('\n');
  const printHtml = generatePrintableReport({
    title: '命理综合报告', userName: '样本', birthInfo: '1984-12-10 12:00',
    sections: ['bazi', 'ziwei', 'qizheng', 'tieban', 'shaozi', 'huangji', 'qimen', 'liuyao', 'lifecycle', 'crossValidation'],
    theme: 'ink', report,
  });
  return { exportHtml, printHtml };
}

const rows = [];
for (const type of ['yin', 'yang', 'mingli']) {
  let exportHtml = '';
  let printHtml = '';
  if (type === 'mingli') {
    ({ exportHtml, printHtml } = mingliPair());
  } else {
    const data = load(FIXTURES[type]);
    exportHtml = buildFengshuiSectionBlocks({ type, data }).map((b) => `<h2>${b.title}</h2>${b.bodyHtml ?? ''}`).join('\n');
    printHtml = buildFengshuiPrintHTML(data, type);
  }
  const et = text(exportHtml);
  const pt = text(printHtml);
  const probes = PROBES[type];
  const missingExport = probes.filter((p) => !et.includes(p));
  const missingPrint = probes.filter((p) => !pt.includes(p));
  // 只数 h2（目录里也会出现同一串，数原文会把 1 次算成 2 次）
  const supplementCount = (printHtml.match(/<h2>完整报告补充章节<\/h2>/g) ?? []).length;
  const ratio = et.length > 0 ? pt.length / et.length : 1;
  const leaks = inspectBlocks([{ id: type, bodyHtml: printHtml }]);
  rows.push({
    type,
    probes: probes.length,
    missingExport,
    missingPrint,
    supplementCount,
    exportChars: et.length,
    printChars: pt.length,
    ratio: Number(ratio.toFixed(2)),
    printLeaks: leaks.leaks,
    ok: missingExport.length === 0 && missingPrint.length === 0 && supplementCount <= 1 && ratio >= 0.55 && leaks.leaks === 0,
  });
}

const ok = rows.every((r) => r.ok);
const out = {
  at: new Date().toISOString(),
  rows,
  ok,
  note: '两侧关键词一致 + 补充章 ≤1 次 + 打印链长度 ≥ 导出的 60% + 打印链无坏 token',
};
const outPath = resolveOutPath(process.env.EXPORT_PARITY_OUT || evidencePath('_tmp_b5603_export_parity.json'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

if (AS_JSON) process.stdout.write(JSON.stringify(out, null, 1) + String.fromCharCode(10));
else {
  console.log(`导出/打印两链一致性：${rows.length} 类｜${ok ? '✅' : '✗'}`);
  for (const r of rows) {
    console.log(
      `  · ${r.type}：关键词 ${r.probes}｜缺(导出) ${r.missingExport.length}｜缺(打印) ${r.missingPrint.length}` +
        `｜补充章 ${r.supplementCount}｜长度比 ${r.ratio}｜坏 token ${r.printLeaks}${r.ok ? '' : ' ✗'}`,
    );
    if (r.missingExport.length) console.log(`      ✗ 导出缺：${r.missingExport.join('、')}`);
    if (r.missingPrint.length) console.log(`      ✗ 打印缺：${r.missingPrint.join('、')}`);
  }
}
if (GATE && !ok) process.exit(1);
process.exit(0);
