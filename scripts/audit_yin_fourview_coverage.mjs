#!/usr/bin/env node
/**
 * B5633 —— **阴宅「要素 × 四视图」覆盖矩阵**（静态消费面审计，机器生成）。
 *
 * 用户要求：「2D、3D、卫星图、3D 卫星都要有；如果 2D 也没有，就把数据加进来。」
 * 这条要求此前**没有任何可核对的清单** —— 每个视图各写各的，缺了只能靠肉眼比。
 *
 * 判据（静态可查）：
 *  ① 每个"报告要素"至少被 **2D 地图** 与 **3D 寻龙** 两个视图消费（阴宅主视图）；
 *  ② 不允许出现"**生产了但一个视图都不消费**"的要素（幽灵字段）；
 *  ③ 不允许出现"**某个视图完全没有任何要素**"（空视图 = 渲染链断了）。
 *
 * 说明：本脚本只看**消费面**（谁读了这份数据），不判断画得好不好 ——
 * 画得好不好由探针（probe_*）与像素判据负责；两者合起来才是"要素可见"。
 *
 * 用法：node scripts/audit_yin_fourview_coverage.mjs [--json] [--gate]
 * 退出码：0 = 通过；1 = 有缺口（--gate 时）；2 = 用法错误。
 */
import fs from 'node:fs';

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log('用法：node scripts/audit_yin_fourview_coverage.mjs [--json] [--gate]');
  process.exit(0);
}
const asJson = argv.includes('--json');
const gate = argv.includes('--gate');

/** 四视图（阴宅） */
const VIEWS = [
  // 只看**渲染侧**（useYinDerived 是共用派生层，不能算作「2D 已画出」）
  { key: '2d', label: '2D 地图', files: ['src/components/visualizations/TerrainMap.tsx'] },
  { key: 'sat', label: '卫星 2D', files: ['src/components/visualizations/TerrainMap.tsx'] },
  { key: '3d', label: '3D 地形', files: ['src/components/visualizations/Terrain3DView.tsx'] },
  // 3D 寻龙 = 场景组件 + 引擎（数据消费多数在引擎里，只查 .tsx 会漏报）
  { key: 'dragon', label: '3D 寻龙', files: ['src/components/visualizations/YinTerrain3DScene.tsx', 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'] },
  { key: 'cesium', label: '3D 卫星(Cesium)', files: ['src/components/panels/yin/useCesiumScene.ts'] },
];

/**
 * 报告要素（`details.*` 或 `bestPoints[0].*`）与"视图里读取它的 token"。
 * token 用**足够具体**的标识（属性名/字段名），避免 `水` 这种单字误命中。
 */
const FEATURES = [
  { name: '龙脉', tokens: ['dragonVeins'] },
  { name: '祖山链(祖山/少祖/父母山)', tokens: ['ancestorChain'] },
  { name: '案山', tokens: ['tableMountain'] },
  { name: '朝山', tokens: ['facingMountain'] },
  { name: '乐山', tokens: ['leShan'] },
  { name: '鬼山', tokens: ['guiShan'] },
  { name: '禽星/曜星', tokens: ['qinXing'] },
  { name: '明堂', tokens: ['mingTang', 'mingtang'] },
  { name: '四象', tokens: ['fourSymbols', 'fourSymbol'] },
  { name: '过峡', tokens: ['gorges', 'gorge'] },
  // 剥换的字段名是 `bohuan`（dragon_classify.detectBohuan 产出，挂 dragonFeatures 下）
  { name: '剥换', tokens: ['bohuan'] },
  { name: '水口', tokens: ['waterGate'] },
  { name: '穴点', tokens: ['xuePoints'] },
  { name: '水法/水系', tokens: ['waterFeatures', 'osmWaterBodies'] },
  { name: '道路', tokens: ['osmRoads'] },
  { name: '高建筑', tokens: ['osmBuildings'] },
  // 2D 侧字段名是 osmTowersList / osmRailwaysList / osmBridges（B3290/B4644）；3D 是 osmStructures
  { name: '桥塔铁路', tokens: ['osmStructures', 'osmTowersList', 'osmRailwaysList', 'osmBridges'] },
  { name: '形家要素', tokens: ['xingjiaElements', 'xingjia'] },
  // 2D 侧不接 prop，自己在 DEM 上跑 extractRidgeValleyLines；3D 接 ridgeValleyLines
  { name: '脊谷骨架', tokens: ['ridgeValleyLines', 'extractRidgeValleyLines', '脊谷'] },
  { name: '洼地积水', tokens: ['depressions'] },
  // 2D 侧自己算 D8 流向场（computeFlowDirectionField），3D 接 prop hydrologyFlow
  { name: '水文流向', tokens: ['hydrologyFlow', 'computeFlowDirectionField'] },
  { name: '风场', tokens: ['windField'] },
  { name: '流动尾迹', tokens: ['flowTrails'] },
  { name: '穴场热力', tokens: ['xueHeatmap'] },
  { name: '龙真伪', tokens: ['dragonAuthenticity'] },
  { name: '开帐', tokens: ['kaizhang'] },
  { name: '龙要素(出脉/入首/星峰/龙格/三落/七要/水口砂/官鬼禽曜)', tokens: ['dragonFeatures', 'deepMarks'] },
  { name: '砂体朝向', tokens: ['sandOrientation'] },
  { name: '禄马贵人', tokens: ['luMaGuiRen'] },
  { name: '黄泉九星', tokens: ['huangQuan', 'nineStar'] },
];

const sources = new Map(VIEWS.map((v) => [v.key, v.files.map((f) => fs.readFileSync(f, 'utf8')).join('\n')]));

const matrix = FEATURES.map((f) => {
  const row = { feature: f.name, views: {} };
  for (const v of VIEWS) {
    const src = sources.get(v.key) ?? '';
    row.views[v.key] = f.tokens.some((t) => src.includes(t));
  }
  return row;
});

const consumedBy = (row) => VIEWS.filter((v) => row.views[v.key]).map((v) => v.label);
const gaps = {
  /** 生产了但一个视图都不读 */
  unread: matrix.filter((r) => consumedBy(r).length === 0).map((r) => r.feature),
  /** 只有 1 个视图读（阴宅主视图要求 ≥2D + 3D 寻龙） */
  single: matrix.filter((r) => consumedBy(r).length === 1).map((r) => `${r.feature}（仅 ${consumedBy(r)[0]}）`),
  /** 缺少 3D 寻龙（阴宅主视图） */
  missingDragon: matrix.filter((r) => !r.views.dragon).map((r) => r.feature),
  /** 缺少 2D（地图主视图） */
  missing2d: matrix.filter((r) => !r.views['2d']).map((r) => r.feature),
  /** 某视图完全为空 */
  emptyViews: VIEWS.filter((v) => matrix.every((r) => !r.views[v.key])).map((v) => v.label),
};

if (asJson) {
  console.log(JSON.stringify({ views: VIEWS.map((v) => v.label), matrix, gaps }, null, 1));
} else {
  const head = ['要素'.padEnd(28), ...VIEWS.map((v) => v.label.padStart(8))].join(' ');
  console.log(head);
  console.log('─'.repeat(head.length));
  for (const r of matrix) {
    console.log([r.feature.padEnd(28), ...VIEWS.map((v) => (r.views[v.key] ? '   ✓    ' : '   ·    '))].join(' '));
  }
  console.log('');
  console.log(`要素 ${matrix.length} 个 ｜ 视图 ${VIEWS.length} 个 ｜ 未读 ${gaps.unread.length} ｜ 单视图 ${gaps.single.length}`);
  if (gaps.unread.length) console.log(`  ✗ 生产了但无人读：${gaps.unread.join('、')}`);
  if (gaps.single.length) console.log(`  ⚠ 只有 1 个视图消费：${gaps.single.join('、')}`);
  if (gaps.missingDragon.length) console.log(`  ✗ 3D 寻龙缺：${gaps.missingDragon.join('、')}`);
  if (gaps.missing2d.length) console.log(`  ✗ 2D 缺：${gaps.missing2d.join('、')}`);
  if (gaps.emptyViews.length) console.log(`  ✗ 空视图：${gaps.emptyViews.join('、')}`);
}

/**
 * **已知缺口基线（棘轮：只能减少，不能增加）**。
 *
 * 这些是"数据有、视图没接"的存量缺口，逐批消掉；任何**新增**缺口都要在这里登记并说明原因，
 * 否则 `--gate` 直接红 —— 这样"用户要求四视图齐全"就有了机器可查的进度表。
 */
const BASELINE = {
  missingDragon: [],   // B5634 已补齐（砂体朝向/禄马贵人/黄泉九星 → 3D 寻龙）
  missing2d: [],       // B5635 已补齐（形家/龙真伪/风场/水文流向/尾迹接入 2D；桥塔与脊谷本就是 2D 自己实现）
  unread: [],
};

const unexpected = {
  unread: gaps.unread.filter((x) => !BASELINE.unread.includes(x)),
  missingDragon: gaps.missingDragon.filter((x) => !BASELINE.missingDragon.includes(x)),
  missing2d: gaps.missing2d.filter((x) => !BASELINE.missing2d.includes(x)),
  emptyViews: gaps.emptyViews,
};
const newlyFixed = {
  missingDragon: BASELINE.missingDragon.filter((x) => !gaps.missingDragon.includes(x)),
  missing2d: BASELINE.missing2d.filter((x) => !gaps.missing2d.includes(x)),
};
const failed = Object.values(unexpected).some((arr) => arr.length > 0);

if (!asJson) {
  const fixedCount = newlyFixed.missingDragon.length + newlyFixed.missing2d.length;
  if (fixedCount > 0) console.log(`  ✓ 本轮已补齐 ${fixedCount} 项（记得从 BASELINE 删掉）：${[...newlyFixed.missingDragon, ...newlyFixed.missing2d].join('、')}`);
  if (failed) {
    console.log(`  ✗ 出现**基线外**缺口：${JSON.stringify(unexpected)}`);
    console.log('    → 要么补接线，要么在 BASELINE 登记并写明原因');
  } else {
    console.log(`  ✓ 无基线外缺口（基线：3D 缺 ${BASELINE.missingDragon.length} ｜ 2D 缺 ${BASELINE.missing2d.length}）`);
  }
}
process.exit(gate && failed ? 1 : 0);
