#!/usr/bin/env node
/**
 * B5687（复审 §06）—— 从五视图运行期探针证据生成**运行时矩阵**文档。
 *
 * 输入：`docs/evidence/_tmp_b5685_fiveview_matrix.json`（probe_b5685 产出）
 * 输出：`docs/阴宅五视图运行时矩阵_20261222.md`
 *
 * 口径：只写**实机读到的计数**（2D 图层组 / 3D 寻龙层对象 / 3D 地形 MapLibre 层 / Cesium 实体）；
 * "—" = 该视图没有专用计数器（不代表没画，只是没有独立可读的计数）。
 */
import fs from 'node:fs';
import { evidencePath } from './lib/out_path.mjs';

const SRC = process.env.FIVEVIEW_EVIDENCE || evidencePath('_tmp_b5685_fiveview_matrix.json');
const OUT = process.env.FIVEVIEW_MATRIX_OUT || 'docs/阴宅五视图运行时矩阵_20261222.md';

const j = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const v = j.views ?? {};
const gc = v['2d']?.groupCounts ?? {};
const dl = v['3d-dragon']?.layers ?? {};
const tl = v['3d']?.debug?.layers ?? [];
const ts = v['3d']?.debug?.sources ?? [];
const cs = v.cesium3d ?? {};
const cdet = cs.layerDetail ?? {};

/** 30 要素 → 实机计数来源（2D 组名 / 3D寻龙层 key / MapLibre 层前缀） */
const FEATURES = [
  ['龙脉', ['龙脉'], ['dragonVeins'], /dragon-veins/, ['龙脉']],
  ['祖山链(祖山/少祖/父母山)', [], ['landmarks'], null, []],
  ['案山', ['朝案山'], [], null, []],
  ['朝山', ['朝案山'], [], null, []],
  ['乐山', ['朝案山'], [], null, []],
  ['鬼山', ['朝案山'], [], null, []],
  ['禽星/曜星', ['官鬼禽曜'], [], null, []],
  ['明堂', ['明堂'], ['landmarks'], null, []],
  ['四象', ['四象'], ['fourSymbols'], null, ['四象']],
  ['过峡', ['寻龙'], ['gorges'], null, []],
  ['剥换', ['寻龙'], [], null, []],
  ['水口', ['标注'], ['landmarks'], null, ['水口砂']],
  ['穴点', ['穴位'], ['xuePoints'], null, ['穴位']],
  ['水法/水系', ['水法', '水系'], ['water', 'hydrology'], null, ['水法']],
  ['道路', ['道路'], ['roads'], null, ['道路']],
  ['高建筑', ['高建筑'], [], null, []],
  ['桥塔铁路', ['桥梁', '塔类', '铁路'], [], null, []],
  ['形家要素', [], ['xingjia'], null, []],
  ['脊谷骨架', ['脊谷'], ['ridgeValley'], null, []],
  ['洼地积水', ['洼地'], ['depressions'], null, []],
  ['水文流向', ['河流'], ['hydrology'], null, []],
  ['风场', [], ['windField'], null, []],
  ['流动尾迹', [], ['flowTrails'], null, []],
  ['穴场热力', [], ['xueHeatmap'], /xue-heatmap/, []],
  ['龙真伪', ['寻龙'], [], null, []],
  ['开帐', ['寻龙'], [], null, []],
  ['龙要素(出脉/入首/星峰/龙格/三落/七要/水口砂/官鬼禽曜)', ['出脉', '入首', '星峰', '龙格', '三落', '七要', '水口砂', '官鬼禽曜'], [], null, ['星峰']],
  ['砂体朝向', ['砂手'], ['fourSymbols'], null, ['砂手']],
  ['禄马贵人', ['禄马贵人'], [], null, []],
  ['黄泉九星', ['黄泉九星'], [], null, ['罗盘']],
];

const fmtCesium = (keys) => {
  if (!keys || !keys.length) return '—';
  const parts = keys.map((k) => (cdet[k] ? `${k}=${cdet[k].entities ?? 0}` : `${k}=无`));
  return parts.join(' / ');
};

const fmt2d = (names) => {
  const parts = names.map((g) => `${g}=${gc[g] ?? '无改组'}`).filter(Boolean);
  return parts.length ? parts.join(' / ') : '—';
};
const fmtDragon = (keys) => {
  const parts = keys.map((k) => (dl[k] ? `${k}=${dl[k].objects}${dl[k].visible ? '' : '(关)'}` : `${k}=无`));
  return parts.length ? parts.join(' / ') : '—';
};
const fmtTl = (re) => (re ? (tl.filter((id) => re.test(id)).length + ' 层') : '—');

const rows = FEATURES.map(([name, g2, dk, re, ck]) =>
  `| ${name} | ${fmt2d(g2)} | ${fmtDragon(dk)} | ${fmtTl(re)} | ${fmtCesium(ck)} |`);

const zeros2d = Object.entries(gc).filter(([, n]) => Number(n) === 0).map(([k]) => k);
const nonEmptyDragon = Object.entries(dl).filter(([, x]) => x.objects > 0).length;
const md = [
  '# 阴宅五视图 · 运行时矩阵（B5687 生成）',
  '',
  `> 证据：\`${SRC.replace(/\\/g, '/')}\`（probe_b5685_fiveview_matrix.mjs 实跑，视角=秦始皇陵，同一份真实报告）`,
  `> 口径：「—」= 该视图没有独立计数器（不代表没画）。括号 (关) = 该层对象存在但默认不可见。`,
  '',
  '## 五视图总览（实机）',
  '',
  '| 视图 | 运行时读到的计数 |',
  '|---|---|',
  `| 2D 地图 | 去重图元 **${v['2d']?.total ?? '—'}**（标注 ${v['2d']?.labeled ?? '—'}）｜图层组 ${Object.keys(gc).length} 个（为 0：${zeros2d.join('、') || '无'}） |`,
  `| 卫星 2D | 去重图元 **${v.satellite?.total ?? '—'}**（同 TerrainMap 内核，只换瓦片源） |`,
  `| 3D 地形（MapLibre） | 样式层 **${tl.length}** 个 / 图源 ${ts.length} 个：${tl.join('、')} |`,
  `| 3D 寻龙（Three.js） | ${v['3d-dragon']?.layerCount ?? '—'} 层中 **${nonEmptyDragon}** 层非空，总对象 ${v['3d-dragon']?.objects ?? '—'} |`,
  `| 卫星 3D（Cesium） | 注册图层 **${cs.layerCount ?? '—'}** 个 ｜ 实体 ${cs.totalEntities ?? '—'} / 标签 ${cs.totalLabels ?? '—'} / 点 ${cs.totalPoints ?? '—'}（viewer 实体 ${cs.viewerEntities ?? '—'}） |`,
  `| Cesium 图层分布 | ${Object.entries(cdet).sort((a, b) => (b[1].entities ?? 0) - (a[1].entities ?? 0)).slice(0, 8).map(([k, x]) => `${k}=${x.entities}`).join('、')} |`,
  '',
  '## 30 要素 × 五视图（能对上的计数）',
  '',
  '| 要素 | 2D 图层组计数 | 3D 寻龙层对象 | 3D 地形(MapLibre) | Cesium |',
  '|---|---|---|---|---|',
  ...rows,
  '',
  '## 跨视图对齐（同一目标 id，四端投影）',
  '',
  (() => {
    const al = j.alignment ?? {};
    const tg = al.targets ?? [];
    const ms = al.multiSummary?.counts ?? {};
    const res = al.multiSummary?.residuals ?? {};
    if (!tg.length) return '（无对齐数据）';
    const views = ['2d', '3d', '3d-dragon', 'cesium3d'];
    const rows = ['| 目标 | ' + views.join(' | ') + ' |', '|---|' + views.map(() => '---').join('|') + '|'];
    for (const t of tg) {
      const cells = views.map((v) => {
        const hit = (al.multi?.[v] ?? []).find((x) => x.id === t.id);
        if (!hit) return '—';
        return hit.inside ? `(${hit.x},${hit.y}) ✓` : `(${hit.x},${hit.y}) 外`;
      });
      rows.push(`| ${t.id} | ${cells.join(' | ')} |`);
    }
    rows.push('', '视口内计数：' + views.map((v) => `${v}=${ms[v]?.inside ?? '—'}/${ms[v]?.total ?? '—'}`).join(' ｜ '));
    rows.push('', '相似变换拟合残差（公共在视口点，旋转+缩放+平移）：' + Object.entries(res).map(([k, x]) => (x ? `${k}: n=${x.n} RMS=${x.rms}px` : `${k}: 不足 3 点`)).join(' ｜ '));
    rows.push('', '> 2D vs 3D寻龙 同为俯视语义，RMS 为几何一致性判据（≤20px 通过）；Cesium 为透视视角，相似拟合残差不作判据（仅记录）。');
    return rows.join('\n');
  })(),
  '',
  '## 3D 寻龙 23 层（对象数 + 默认可见）',
  '',
  '| 层 | 对象数 | 默认可见 |',
  '|---|---:|---|',
  ...Object.entries(dl).map(([k, x]) => `| ${k} | ${x.objects} | ${x.visible ? '是' : '否'} |`),
  '',
  '## 2D 图层组（34 组）',
  '',
  '| 组 | 子项数 |',
  '|---|---:|',
  ...Object.entries(gc).map(([k, n]) => `| ${k} | ${n} |`),
  '',
].join('\n');

fs.writeFileSync(OUT, md, 'utf8');
console.log(`✅ 已生成 ${OUT}（2D 组 ${Object.keys(gc).length} ｜ 寻龙层 ${Object.keys(dl).length} ｜ MapLibre 层 ${tl.length}）`);
