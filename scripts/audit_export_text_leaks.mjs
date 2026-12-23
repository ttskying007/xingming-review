#!/usr/bin/env node
/**
 * B5578/B5579 —— **三类报告导出正文（SSR）的显示泄漏闸门**（命理 23 章 + 阳宅 12 章 + 阴宅 11 章）。
 *
 * 为什么需要它：命理 20 章的导出 HTML 由 `buildSectionBlocks` 生成，
 * 此前只有浏览器探针（`probe_b5276`）看**屏幕**文本；**导出正文**没有判据。
 * 阳宅/阴宅各有覆盖闸（`audit_yang_export_coverage` / `audit_yin_export_key_coverage`），
 * 命理这一侧是空的 —— 而 B5325 的真实现场（皇极条文表 5 个 `[object Object]`）
 * 正好只在导出里可见（表格是导出专有排版）。
 *
 * 判据（`scripts/lib/export_text_leaks.mjs` 单一来源）：
 *  ① 每章正文不得出现 `[object Object]` / `NaN` / `Infinity` / `undefined` / `\uFFFD`；
 *  ② 非占位章节长度 ≥ 40（防"空壳章"——标题 + 空表也算有内容）；
 *  ③ 20 章都要被真的构建出来（不是只构建了一半）。
 *
 * B5579 扩围：阳宅/阴宅以前只有"字段覆盖"闸（值有没有上纸），没有"文本泄漏"闸；
 * 三类共用同一份 `export_text_leaks` 判据。命理要真编译（~35s），阳宅/阴宅用**已提交的真实报告**夹具（~2s）。
 * 阴宅夹具第一轮就抓到判据自身的假红：`yin_manual` 33 字，内容是
 * 「本次分析无手动干预记录…」——诚实的"无事可报"，不是空壳 ⇒ 占位词表补「无手动干预」。
 *
 * 用法：
 *   node_modules/tsx/dist/cli.mjs scripts/audit_export_text_leaks.mjs [--json] [--gate] [--inject-leak]
 *   （`--gate`：任何泄漏/空壳/缺章 ⇒ exit 1；不带则只打印）
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath } from './lib/out_path.mjs';
import { inspectBlocks, LEAK_TOKENS, findRawKeyLabels, findRawValueCodes, findOverPreciseNumbers, findBareKeyCells } from './lib/export_text_leaks.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const asGate = args.includes('--gate');
/**
 * 反证演练（B5578）：在构建结果后面塞一章带泄漏的假正文，闸门**必须**变红。
 * 由 `tests/server/b5578_*` 调用；正常跑不会用到。
 */
const INJECT_LEAK = args.includes('--inject-leak');

const { compileFullReport } = await import('../src/engine/processor.ts');
const { buildSectionBlocks } = await import('../src/utils/report_section_content.ts');
const { getSectionsByCategory } = await import('../src/components/report/v2/section_registry.ts');

/** 固定盘：1984-12-10 12:00 上海（与 b5292 / dump_report_keys 同盘，便于横向对照）。 */
const CONFIG = {
  sourceEdition: 'XMSY_V1_GUJI',
  siyuAlgorithm: 'CONSTANT_DRIVE',
  mansionSystem: 'CLASSICAL_LIMIT',
  dayNightPrecision: false,
};

const { buildFengshuiSectionBlocks } = await import('../src/utils/report_section_content.ts');

/** B5593：择日完整报告（用户要求"导出 PDF/WORD 必须包含所有内容"） */
const { comprehensiveSelection } = await import('../src/engine/date_selection/index.ts');
const { buildZeriSections } = await import('../src/utils/zeri_report_content.ts');
const { buildFengshuiPrintHTML } = await import('../src/utils/fengshui_pdf_export.ts');

/** 三类报告各自的 FRESHNESS 口径：命理真编译；阳宅/阴宅用**已提交的真实报告**（避免每次 30s 出站）。 */
const MINGLI_CHART = '1984-12-10 12:00 Asia/Shanghai 男';
const YANG_FIXTURE = 'docs/evidence/_tmp_b5524_yang_report.json';
const YIN_FIXTURE = 'docs/evidence/_tmp_b4235_report_with_buildings.json';

const report = compileFullReport('1984-12-10 12:00:00', 117.22, 31.82, CONFIG, 'Asia/Shanghai', '男', '未婚');
const mingliSections = getSectionsByCategory('mingli');
const mingliBlocks = buildSectionBlocks({
  sections: mingliSections,
  mingli: { report, userName: '（体检盘）', birthInfo: '1984-12-10 12:00 上海' },
  // 命理章节不会走这两个分支；给空对象只为满足入参
  yang: {},
  yin: {},
});
const yangSections = getSectionsByCategory('yang');
const yinSections = getSectionsByCategory('yin');

function loadFixture(p) {
  if (!fs.existsSync(p)) return null;
  const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
  return raw?.report ?? raw;
}

const yangRaw = loadFixture(YANG_FIXTURE);
const yinRaw = loadFixture(YIN_FIXTURE);
const yangBlocks = yangRaw
  ? buildFengshuiSectionBlocks({ type: 'yang', data: yangRaw, sections: yangSections })
  : [];
const yinBlocks = yinRaw
  ? buildFengshuiSectionBlocks({ type: 'yin', data: yinRaw, sections: yinSections })
  : [];

/**
 * B5580 —— **退化输入**：半截报告/旧缓存也会被导出（B4460 同族）。
 * 健康盘只能证明"字段读对了"，证明不了"缺字段时印什么"。
 * 三种退化输入都必须：泄漏 0、空正文 0、空壳 0（占位文案允许）。
 */
const DEGENERATE = [
  { key: 'deg-null', label: '命理·report=null', report: null },
  { key: 'deg-empty', label: '命理·report={}', report: {} },
  { key: 'deg-partial', label: '命理·半截 baziChart', report: { inputData: { birthDateTime: '1984-12-10' }, baziChart: { year: '甲子' } } },
];

const ZERI_CTX = {
  ownerBazi: {
    year: { stem: '甲', branch: '子' }, month: { stem: '丙', branch: '寅' },
    day: { stem: '庚', branch: '午' }, hour: { stem: '壬', branch: '午' },
  },
  sitting: '子', facing: '午', eventType: '开业',
  yearRange: [2026, 2026], monthRange: [3, 3],
};
const zeriResult = comprehensiveSelection(ZERI_CTX);
const zeriSections = buildZeriSections(zeriResult, {
  eventType: '开业', sitting: '子', facing: '午',
  yearRange: [2026, 2026], monthRange: [3, 3],
  ownerBazi: ZERI_CTX.ownerBazi, methodNames: zeriResult.methodResults.map((m) => m.methodName),
});
const zeriBlocks = zeriSections.map((x) => ({ id: x.id, bodyHtml: x.bodyHtml }));
const zeriHtml = zeriBlocks.map((b) => b.bodyHtml).join('\n');
const zeriDates = new Set([...zeriHtml.matchAll(/2026-03-\d\d/g)].map((m) => m[0]));

/**
 * B5597 —— **旧打印链也要判**：`buildFengshuiPrintHTML`（阴/阳 PDF 打印）是另一份装配，
 * 之前只判 `buildFengshuiSectionBlocks` ⇒ 两份出口可以各说各话。
 */
const legacyYang = buildFengshuiPrintHTML(loadFixture(YANG_FIXTURE) ?? {}, 'yang');
const legacyYin = buildFengshuiPrintHTML(loadFixture(YIN_FIXTURE) ?? {}, 'yin');

const groups = [
  { key: 'zeri', label: '择日（真跑引擎）', sections: zeriSections.map((x) => ({ id: x.id })), blocks: zeriBlocks },
  { key: 'legacy-yang', label: '阳宅（旧打印链）', sections: [{ id: 'legacy' }], blocks: [{ id: 'legacy', bodyHtml: legacyYang }] },
  { key: 'legacy-yin', label: '阴宅（旧打印链）', sections: [{ id: 'legacy' }], blocks: [{ id: 'legacy', bodyHtml: legacyYin }] },
  { key: 'mingli', label: '命理（真编译）', sections: mingliSections, blocks: mingliBlocks },
  { key: 'yang', label: '阳宅（真实报告夹具）', sections: yangSections, blocks: yangBlocks },
  { key: 'yin', label: '阴宅（真实报告夹具）', sections: yinSections, blocks: yinBlocks },
].map((g) => {
  const blocks = INJECT_LEAK && g.key === 'mingli'
    ? [...g.blocks, { id: 'ml__selftest__', bodyHtml: '<td>[object Object]</td>' }]
    : g.blocks;
  const ins = inspectBlocks(blocks);
  return {
    key: g.key,
    label: g.label,
    sections: ins.sections,
    expectedSections: g.sections.length,
    placeholders: ins.placeholders,
    leaks: ins.leaks,
    tooShort: ins.tooShort,
    empty: ins.empty,
    missingSections: g.sections.map((s) => s.id).filter((id) => !ins.rows.some((r) => r.id === id)),
    fixtureMissing: (g.key === 'yang' && !yangRaw) || (g.key === 'yin' && !yinRaw),
    rows: ins.rows,
  };
});

for (const d of DEGENERATE) {
  const blocks = buildSectionBlocks({ sections: mingliSections, mingli: { report: d.report }, yang: {}, yin: {} });
  const ins = inspectBlocks(blocks);
  groups.push({
    key: d.key,
    label: d.label,
    sections: ins.sections,
    expectedSections: mingliSections.length,
    placeholders: ins.placeholders,
    leaks: ins.leaks,
    tooShort: ins.tooShort,
    empty: ins.empty,
    missingSections: mingliSections.map((s) => s.id).filter((id) => !ins.rows.some((r) => r.id === id)),
    fixtureMissing: false,
    rows: ins.rows,
  });
}

/**
 * B5581 —— **风水侧也要喂退化数据**：阳宅罗盘章曾在这种情况下整章 0 字
 * （没有 `input` ⇒ 坐山/朝向/城市三行被 `kvTable` 全过滤 + 立向正文为空）。
 */
for (const type of ['yang', 'yin']) {
  const defs = getSectionsByCategory(type);
  for (const [label, data] of [['empty', {}], ['nullish', { results: [{}] }]]) {
    const blocks = buildFengshuiSectionBlocks({ type, data, sections: defs });
    const ins = inspectBlocks(blocks);
    groups.push({
      key: `deg-${type}-${label}`,
      label: `${type === 'yang' ? '阳宅' : '阴宅'}·data=${label}`,
      sections: ins.sections,
      expectedSections: defs.length,
      placeholders: ins.placeholders,
      leaks: ins.leaks,
      tooShort: ins.tooShort,
      empty: ins.empty,
      missingSections: defs.map((s) => s.id).filter((id) => !ins.rows.some((r) => r.id === id)),
      fixtureMissing: false,
      rows: ins.rows,
    });
  }
}

const totals = groups.reduce(
  (a, g) => ({
    sections: a.sections + g.sections,
    leaks: a.leaks + g.leaks,
    placeholders: a.placeholders + g.placeholders,
    tooShort: a.tooShort + g.tooShort.length,
    empty: a.empty + g.empty.length,
    missingSections: a.missingSections + g.missingSections.length,
    fixtureMissing: a.fixtureMissing + (g.fixtureMissing ? 1 : 0),
  }),
  { sections: 0, leaks: 0, placeholders: 0, tooShort: 0, empty: 0, missingSections: 0, fixtureMissing: 0 },
);

/**
 * B5593 —— 择日"完整导出"的硬判据：
 *  - 全部天数都要出现（`totalDays` = html 里能数到的日期数）；
 *  - 每个流派的明细章都在（不是只写综合推荐）；
 *  - 正文不得出现"列前/前 N"的截断话术（导出是完整版，不是面板版）；
 *  - `allCandidates` 必须在（缺了说明退回 15 日版 = 不完整）。
 */
const zeriMethodSections = zeriSections.filter((x) => x.id.startsWith('zeri_method_')).length;
const zeriTruncationPhrases = (zeriHtml.match(/列前\s*\d+|前\s*15\s*日|前\s*10\s*个/g) ?? []).length;
/**
 * B5599 —— 择日「逐日详批」完整性：每一天都要有 综合分析 / 推荐时辰表，
 * 并且排名表要带 **时柱** 与 **命中流派名**（旧表只有数量，用户看不到是哪派推荐）。
 */
const zeriDetailDays = (zeriHtml.match(/综合分析：/g) ?? []).length;
const zeriHourTables = (zeriHtml.match(/推荐时辰（\d+ 个/g) ?? []).length;
const zeriOk = zeriDates.size === (zeriResult.totalDays ?? 0)
  && Array.isArray(zeriResult.allCandidates) && zeriResult.allCandidates.length === zeriDates.size
  && zeriMethodSections === zeriResult.methodResults.length
  && zeriTruncationPhrases === 0
  && zeriDetailDays === zeriDates.size
  && zeriHourTables === zeriDates.size;

/**
 * B5596 —— **导出里"共 N 条，列前 M"（M<N）必须为 0**：用户要求"所有内容都要导出"。
 * 只认"真的截断"（M<N）；"共 N 项，另有 K 项为嵌套结构""其中 M 个有评分明细"不算。
 */
/**
 * B5595b —— **未中文化的键/值**：四类报告共用同一判据（此前只有风水两道闸查）。
 * 覆盖章（诊断/紫微深化/八字古籍篇）会展开大量嵌套结构，没有这一步等于"内容有了但都是英文键"。
 */
const rawKeyHits = groups.flatMap((g) => {
  const html = (g.blocks ?? []).map((b) => b.bodyHtml ?? '').join('\n');
  const k = findRawKeyLabels(html);
  const v = findRawValueCodes(html);
  return { group: g.key, keys: k.keys, values: v.values };
}).filter((x) => x.keys.length > 0 || x.values.length > 0);

/**
 * B5621 —— **表格行里裸出的英文键名**（`findRawKeyLabels` 的盲区：`<td>chart</td>` 没有等号）。
 * 只对「真实报告夹具」跑：键来自报告本身，单元格整格相等才算，避免误伤正文英文术语。
 */
const bareKeyHits = [
  { group: 'legacy-yang', html: legacyYang, report: loadFixture(YANG_FIXTURE) },
  { group: 'legacy-yin', html: legacyYin, report: loadFixture(YIN_FIXTURE) },
].flatMap(({ group, html, report }) => {
  const keys = new Set();
  for (const r of (report?.report?.results ?? report?.results ?? [])) {
    for (const k of Object.keys(r?.details ?? {})) keys.add(k);
  }
  const hit = findBareKeyCells(html, keys);
  return hit.total ? [{ group, keys: hit.keys }] : [];
});

/**
 * B5606 —— **数字精度**：坐标/比例不得带浮点尾巴（面板是 toFixed(5)）。
 */
const overPrecise = groups.flatMap((g) => {
  const html = (g.blocks ?? []).map((b) => b.bodyHtml ?? '').join('\n');
  const hit = findOverPreciseNumbers(html);
  return hit.total ? [{ group: g.key, numbers: hit.numbers }] : [];
});

const truncPattern = /共\s*(\d+)\s*(?:条|项|个|日)[^<]{0,16}列前\s*(\d+)/g;
const truncatedLists = groups.flatMap((g) => {
  const html = (g.blocks ?? []).map((b) => b.bodyHtml ?? '').join('\n');
  return [...html.matchAll(truncPattern)]
    .filter((m) => Number(m[2]) < Number(m[1]))
    .map((m) => ({ group: g.key, total: Number(m[1]), shown: Number(m[2]) }));
});

const ok = totals.leaks === 0 && totals.tooShort === 0 && totals.empty === 0
  && totals.missingSections === 0 && totals.fixtureMissing === 0 && zeriOk
  && truncatedLists.length === 0 && rawKeyHits.length === 0 && overPrecise.length === 0
  && bareKeyHits.length === 0;
const out = {
  at: new Date().toISOString(),
  chart: MINGLI_CHART,
  fixtures: { yang: YANG_FIXTURE, yin: YIN_FIXTURE },
  tokens: LEAK_TOKENS,
  truncatedLists,
  rawKeyHits,
  bareKeyHits,
  overPrecise,
  zeri: {
    totalDays: zeriResult.totalDays ?? 0,
    datesInReport: zeriDates.size,
    allCandidates: zeriResult.allCandidates?.length ?? 0,
    methodSections: zeriMethodSections,
    methods: zeriResult.methodResults.length,
    truncationPhrases: zeriTruncationPhrases,
    detailDays: zeriDetailDays,
    hourTables: zeriHourTables,
    ok: zeriOk,
  },
  ...totals,
  groups,
  ok,
};

const outPath = path.resolve(evidencePath('_tmp_b5579_export_text_leaks.json'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

if (asJson) {
  process.stdout.write(JSON.stringify(out, null, 1) + String.fromCharCode(10));
} else {
  console.log(
    `导出正文（四类）：${totals.sections} 章｜占位 ${totals.placeholders}｜**泄漏 ${totals.leaks}**` +
      `｜空壳 ${totals.tooShort}｜空正文 ${totals.empty}｜缺章 ${totals.missingSections}｜缺夹具 ${totals.fixtureMissing}` +
      `｜择日 ${zeriDates.size}/${zeriResult.totalDays ?? 0} 日·${zeriMethodSections} 派章·截断话术 ${zeriTruncationPhrases}·逐日详批 ${zeriDetailDays}/${zeriDates.size}` +
      `｜列前M<N ${truncatedLists.length}` +
      `｜未中文化键/值组 ${rawKeyHits.length}` +
      `｜裸键单元格 ${bareKeyHits.reduce((a, b) => a + b.keys.length, 0)}` +
      `｜浮点尾巴 ${overPrecise.length}` +
      `${ok ? ' ✅' : ' ✗'}`,
  );
  for (const o of overPrecise.slice(0, 6)) console.log(`  ✗ 浮点尾巴 [${o.group}]: ${o.numbers.slice(0, 6).join(', ')}`);
  for (const b of bareKeyHits) console.log(`  ✗ 表格首列英文键 [${b.group}]：${b.keys.slice(0, 10).join(', ')}${b.keys.length > 10 ? ` …共 ${b.keys.length} 个` : ''}`);
  for (const r of rawKeyHits.slice(0, 10)) {
    if (r.keys.length) console.log(`  ✗ 未中文化键名 [${r.group}]: ${r.keys.join(', ')}`);
    if (r.values.length) console.log(`  ✗ 未中文化值 [${r.group}]: ${r.values.join(', ')}`);
  }
  for (const t of truncatedLists.slice(0, 10)) console.log(`  ✗ 截断未导出全量：${t.group} 共 ${t.total} 列前 ${t.shown}`);
  for (const g of groups) {
    console.log(
      `  · ${g.label}：${g.sections} 章（注册表 ${g.expectedSections}）｜占位 ${g.placeholders}` +
        `｜泄漏 ${g.leaks}｜空壳 ${g.tooShort.length}｜空正文 ${g.empty.length}${g.fixtureMissing ? '｜⚠缺夹具' : ''}`,
    );
    for (const r of g.rows) {
      const bad = r.leakTotal > 0 ? ` ⚠泄漏 ${JSON.stringify(r.leaks)}` : '';
      const short = `${r.tooShort ? ' ⚠空壳' : ''}${r.empty ? ' ⚠空正文' : ''}`;
      if (bad || short) console.log(`      · ${r.id} len=${r.len}${bad}${short}`);
    }
    for (const id of g.missingSections) console.log(`      · 缺章：${id}`);
  }
}

if (asGate && !ok) process.exit(1);
process.exit(0);
