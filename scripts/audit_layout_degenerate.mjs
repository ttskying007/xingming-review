#!/usr/bin/env node
/**
 * audit_layout_degenerate.mjs —— 门店 / 居家布局的**跨样本恒定字段**审计（B4862）
 *
 * 为什么需要它：`audit:degenerate`（B4493）只覆盖 `/api/calculate`（命理九系）；
 * **门店布局与居家布局是纯前端引擎**（无 API），所以从未被"恒空/恒定"检查过。
 * 而这两块恰恰有过"整块静默消失"的先例（B4091 `siteExtended` / B4092 `frontDesign` 被 catch 吞掉）。
 *
 * 做法：构造 5 组不同输入（坐向 × 年份 × 楼层 × 性别 × 户型）→ 跑
 *   `analyzeYangHouse` → `designShopLayout` / `designResidentialLayout`
 * → 摊平标量（深度≤3）→ 比"5 组完全相同"与"零方差/顶格"。
 *
 * 用法：
 *   npm run audit:layout-degenerate -- [--json] [--gate]
 *   LAYOUT_DEGEN_EVIDENCE=<path>   证据落点（测试里指向 fixtures，避免改写 docs/evidence）
 *
 * ⚠ **不能用 `node` 直接跑**（B5066）：本文件 `import` 了 `../src/engine/fengshui/constants`（**`.ts`**），
 *   直接交给 `node` 会抛 `ERR_MODULE_NOT_FOUND: .../fengshui/constants` ——
 *   那个报错看起来像"导入写错/文件删了"，实际只是"没用 tsx"。
 *
 * 退出码：0 = 通过（或仅在基线内）；1 = `--gate` 且未登记恒定项 > 基线
 */
import { loadTs } from './lib/tsx_guard.mjs';   // B5209：TS 引擎 import 要带 tsx 提示
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import fs from 'node:fs';
import path from 'node:path';
import { detectDegenerate, findExtraRegistrations } from './lib/degenerate_fields.mjs';   // B4874：单一真源
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--gate', '--md']);
const argv = process.argv.slice(2);
const JSON_OUT = argv.includes('--json');
const GATE = argv.includes('--gate');
const BASELINE = Number(process.env.LAYOUT_DEGEN_BASELINE ?? 0);

/** 5 组输入：坐向 / 年份 / 楼层 / 性别 / 户型尺寸 各不相同 */
const CASES = [
  { label: '子山午向·2020·5F·男', sitting: '子', facing: '午', year: 2020, floor: 5, gender: 'male', ownerBirthYear: 1990, btype: '零售', size: [10, 8] },
  { label: '丑山未向·2015·1F·女', sitting: '丑', facing: '未', year: 2015, floor: 1, gender: 'female', ownerBirthYear: 1985, btype: '餐饮', size: [12, 9] },
  { label: '卯山酉向·2010·12F·男', sitting: '卯', facing: '酉', year: 2010, floor: 12, gender: 'male', ownerBirthYear: 1978, btype: '科技', size: [8, 6] },
  { label: '午山子向·2005·3F·女', sitting: '午', facing: '子', year: 2005, floor: 3, gender: 'female', ownerBirthYear: 1995, btype: '茶馆', size: [9, 7] },
  { label: '酉山卯向·2023·22F·男', sitting: '酉', facing: '卯', year: 2023, floor: 22, gender: 'male', ownerBirthYear: 2000, btype: '美容美发', size: [11, 7] },
];

const { analyzeYangHouse } = await loadTs(import.meta.url, '../src/engine/fengshui/yang/index.ts');
const { designShopLayout } = await loadTs(import.meta.url, '../src/engine/fengshui/yang/shop_layout_engine.ts');
const { designResidentialLayout } = await loadTs(import.meta.url, '../src/engine/fengshui/yang/residential_layout_engine.ts');

function run(c) {
  const [w, d] = c.size;
  const yang = {
    sitting: c.sitting, facing: c.facing, buildYear: c.year, moveInYear: c.year,
    floor: c.floor, ownerBirthYear: c.ownerBirthYear, gender: c.gender,
    latitude: 34.3, longitude: 109.0, city: '西安',
  };
  const report = analyzeYangHouse(yang);

  const shop = designShopLayout({
    floorPlan: { width: w, depth: d, height: 3.2, doors: [{ x: 0, y: d / 2, width: 1 }], windows: [{ x: w, y: d / 2, width: 2 }] },
    sitting: c.sitting, facing: c.facing, year: c.year,
    favorableElements: ['水'], businessType: c.btype,
    latitude: 34.3, longitude: 109.0,
  }, report);

  const residential = designResidentialLayout({
    floorPlan: {
      id: 'fp1', name: '样例户型',
      rooms: [
        { id: 'r1', name: '客厅', type: 'living', x: 0, y: 0, width: Math.round(w * 0.4), depth: Math.round(d * 0.5) },
        { id: 'r2', name: '卧室', type: 'bedroom', x: Math.round(w * 0.4), y: 0, width: Math.round(w * 0.3), depth: Math.round(d * 0.5) },
      ],
      doors: [{ id: 'd1', x: 0, y: d / 2, width: 1, height: 2.1 }],
      dimensions: { width: w, height: d }, orientation: 0,
    },
    sitting: c.sitting, facing: c.facing, year: c.year,
    ownerBirthYear: c.ownerBirthYear, ownerGender: c.gender,
    favorableElements: ['水'], familyMembers: [],
  }, report);

  return { yangScore: report.overallScore, ...shop, residential };
}

const reports = CASES.map((c) => ({ label: c.label, report: run(c) }));

/**
 * 已知"跨样本恒定是正确"的（必须写清**为什么**，B4493 口径）。
 * 键是摊平后的路径前缀。
 */
const KNOWN_STRUCTURAL = {
  'inputProvenance': '静态来源标记（哪些入参是用户给的 / 推定的），与坐向年代无关',
  'inputProvenanceNote': '同上，是一句固定说明',
  'residential.passageScoreAdjustment': '该样例无自定义条文 ⇒ 恒为 0（有条文时会变）',
  'passageScoreAdjustment': '同上（门店侧）',
  'residential.energyDistribution': '样例户型只有两间房 ⇒ 分布格数固定（真实户型会变）',
  /**
   * 下面三条是**判据本身的粗糙点**，如实登记（不修判据的原因见台账 B4862）：
   * `flattenScalars` 把所有数组项压到同一个路径 `recommendations[]`，
   * 于是 `Map.set` 只留下**最后一项** —— 实测末项都是通用建议（如"入户玄关宜放鞋柜"），
   * 与坐向无关是正常的；**首项确实随坐向变**（"五黄煞位(宫3)/(宫1)/(宫4)"）。
   * 若要精确到"每一项是否恒定"，需要给 `flattenScalars` 加索引，
   * 但那会同时改变 `audit:degenerate`（命理）的基线 ⇒ 留待单独批次。
   */
  'recommendations[0]': '数组项带索引后逐项比较；第 1 条 `recommendations[]`（只比末项 = 通用建议）；首项随坐向变',
  'residential.recommendations[0]': '同上（居家侧第 1 条）',
  'residential.recommendations[1]': '同上（居家侧第 2 条：通用玄关建议，与坐向无关）',
  'residential.recommendations[2]': '同上（居家侧第 3 条：同样是与坐向无关的通用建议）',
  'siteExtended.kongwang.scorePenalty': '样例 5 组均未犯空亡 ⇒ 恒 0；真犯空亡时非 0（B3350 有锁）',
  /**
   * B4872 —— `flattenScalars` 改成带索引后，这三条要按 `[0]/[1]/[2]` 逐项登记
   * （样例 5 组都没传自定义条文 ⇒ 每条 evidence 的 delta/confidence 恒 0）。
   */
  'passageEvidence[0].scoreDelta': '样例未传自定义条文 ⇒ 恒 0（B4406 有锁）',
  'passageEvidence[0].rawScoreDelta': '同上（原始增量）',
  'passageEvidence[0].confidence': '同上（无条文即无置信度）',
  'passageEvidence[1].scoreDelta': '同上（第 2 条 evidence）',
  'passageEvidence[1].rawScoreDelta': '同上（第 2 条原始增量）',
  'passageEvidence[1].confidence': '同上（第 2 条无置信度）',
  'passageEvidence[2].scoreDelta': '同上（第 3 条 evidence）',
  'passageEvidence[2].rawScoreDelta': '同上（第 3 条原始增量）',
  'passageEvidence[2].confidence': '同上（第 3 条无置信度）',
};

const result = detectDegenerate(reports, { maxDepth: 3, knownStructural: KNOWN_STRUCTURAL });

/**
 * `detectDegenerate` 已按 `knownStructural` 的 `reason` 自动分成
 * `unknownConstants`（无理由）与 `knownGapsHit`（已知缺口）⇒ 这里直接用，不再自己过滤
 * （自己过滤会重复实现判据，B3870/R 口径：同一不变量只许一份）。
 */
/**
 * **B5210 —— 首行曾打印 `已登记 undefined`。**
 *
 * 现场：`summary.knownCovered` **从未被赋值**（summary 里只有 `knownGaps`）⇒ 读者看到一个
 * 真正的 `undefined` 被当作数字打印出来。这类"字段名与值不一致"是本会话反复抓的一类
 * （B5051/B5052），只是这次出现在**工具自己的输出**里。
 * 现：改成实际存在的三项（零方差 / 已知缺口 / 未登记），并保留"未登记 0"这个闸门口径。
 */
const unknown = result.unknownConstants ?? [];

const summary = {
  at: new Date().toISOString(),
  batch: 'B4862',
  cases: CASES.length,
  keysSeen: result.summaries?.keysSeen ?? null,
  constants: (result.constants ?? []).length,
  zeroVariance: (result.zeroVariance ?? []).length,
  saturated: (result.saturated ?? []).length,
  knownGaps: (result.knownGapsHit ?? []).length,
  unknownConstants: unknown.map((c) => `${c.path ?? c.key ?? String(c)}（${c.kind ?? '?'}）`),
};

// B5576：默认落点走 evidencePath（`XMSY_EVIDENCE_DIR` 可整体改道，预检不再写仓库）
const evidenceFile = process.env.LAYOUT_DEGEN_EVIDENCE
  || evidencePath('_tmp_b4862_layout_degenerate.json');
fs.mkdirSync(path.dirname(evidenceFile), { recursive: true });
fs.writeFileSync(evidenceFile, JSON.stringify(summary, null, 1));

if (JSON_OUT) {
  console.log(JSON.stringify(summary, null, 1));
} else {
  console.log(`门店/居家布局恒定字段审计：${summary.cases} 组输入 ｜ 恒定 ${summary.constants} ｜ 零方差 ${summary.zeroVariance} ｜ 已知缺口 ${summary.knownGaps} ｜ **未登记 ${summary.unknownConstants.length}**`);
  if (summary.saturated.length) console.log(`  顶格/零方差：${summary.saturated.length} 项`);
  for (const k of summary.unknownConstants.slice(0, 20)) console.log('  ·', k);
  console.log(`证据 → ${evidenceFile}`);
}

if (GATE && summary.unknownConstants.length > BASELINE) {
  console.error(`✗ 未登记恒定字段 ${summary.unknownConstants.length} > 基线 ${BASELINE}`);
  process.exit(1);
}
process.exit(0);
