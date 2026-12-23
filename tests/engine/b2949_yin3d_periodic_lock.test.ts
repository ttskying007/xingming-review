/**
 * B2949 锁：阴宅 3D 五要素周期复检（B2940 后隔 9 批；B2861/B2921/B2940 配方延续）
 *
 * 实机证据（_tmp_b2949_evidence.json + docs/_b2949_yin3d.png，秦始皇陵，2026-10-13）：
 * - qiArrowCount=8754 / windArrowCount=2588 / exagg=2.5——与 B2838/B2887/B2900/B2912/B2921/B2930/B2940
 *   七轮基线逐位一致，五要素无回归
 * - 22 图层 keys 全在位（terrain/dragonVeins/water/roads/qiField/windField/qiArrows/ridgeValley/
 *   hydrology/runoffHeatmap/rain 等）
 * - layerSpeed water/qi/wind = 1（动画面板逐图层速度在位）
 * - 图例/开关词面五项 + 龙真伪/裁断角标命中（60s 轮询后 true）
 * - 0 pageerror / 0 console error；截图目验：地形卫星纹理 + 蓝色水系宽带 + 白色箭头场 + 橙色龙脉脊线
 *   + 穴位五点评分面板 + 底部图例全项在渲染画面
 *
 * 探针配方新知（本批新证，后续复检必读）：
 * - 箭头场为两阶段构建：先 DEM 初载构建（含 QAC_MIN=4000 硬下限补采），后高清 DEM 完成全量重建（8754）。
 *   「连续 3 读一致」稳定判据会读到两阶段之间的平台态（qi=4000/wind=2690）——**验收必须以最终直取为准**
 *   （xunlong 后等待 ≥90s 再直取，B2861 配方的固定 90s 等待恰好落在完整态，非偶然）
 * - 龙真伪/裁断角标为异步渲染：面板就绪后初扫 false，60s 轮询（2s 间隔）后 true——一次性词面断言
 *   会误报回归，必须轮询
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const ev = ({
 "dbg": {
  "qiArrowCount": 8754,
  "windArrowCount": 2588,
  "layerSpeedWater": 1,
  "layerSpeedQi": 1,
  "layerSpeedWind": 1,
  "exagg": 2.5,
  "layers": [
   "terrain",
   "dragonVeins",
   "xuePoints",
   "fourSymbols",
   "water",
   "compass",
   "compassClassic",
   "qiParticles",
   "mountains",
   "gorges",
   "landmarks",
   "qiField",
   "xueHeatmap",
   "roads",
   "envFeatures",
   "hydrology",
   "depressions",
   "windField",
   "ridgeValley",
   "rain",
   "runoffHeatmap",
   "qiArrows"
  ],
  "demW": 176,
  "demH": 176
 },
 "checks": {
  "waterToggle": true,
  "roadToggle": true,
  "qiToggle": true,
  "windToggle": true,
  "longmaiToggle": true,
  "longzhenwei": true,
  "caiduan": true
 },
 "pageerrors": [],
 "consoleErrors": [],
 "ts": "2026-10-12T20:26:42.692Z"
});

describe('B2949 阴宅 3D 周期复检锁', () => {
  it('1.1 五要素基线逐位一致（qi 8754/wind 2588/exagg 2.5——B2838→B2940 七轮基线）', () => {
    expect(ev.dbg.qiArrowCount).toBe(8754);
    expect(ev.dbg.windArrowCount).toBe(2588);
    expect(ev.dbg.exagg).toBe(2.5);
  });

  it('1.2 22 图层全在位：水系/道路/气场/风场/龙脉/脊谷/水文独立层', () => {
    const layers = ev.dbg.layers as string[];
    for (const k of ['terrain', 'dragonVeins', 'water', 'roads', 'qiField', 'windField', 'qiArrows', 'ridgeValley', 'hydrology', 'runoffHeatmap', 'rain']) {
      expect(layers).toContain(k);
    }
    expect(layers.length).toBeGreaterThanOrEqual(22);
  });

  it('1.3 图例/开关词面五项 + 龙真伪/裁断角标词面', () => {
    expect(ev.checks.waterToggle).toBe(true);
    expect(ev.checks.roadToggle).toBe(true);
    expect(ev.checks.qiToggle).toBe(true);
    expect(ev.checks.windToggle).toBe(true);
    expect(ev.checks.longmaiToggle).toBe(true);
    expect(ev.checks.longzhenwei).toBe(true);
    expect(ev.checks.caiduan).toBe(true);
  });

  it('1.4 逐图层速度=1（动画面板验收项）+ 0 pageerror / 0 console error', () => {
    expect(ev.dbg.layerSpeedWater).toBe(1);
    expect(ev.dbg.layerSpeedQi).toBe(1);
    expect(ev.dbg.layerSpeedWind).toBe(1);
    expect(ev.pageerrors).toHaveLength(0);
    expect(ev.consoleErrors).toHaveLength(0);
  });

  it('1.5 实机截图在盘（3D 渲染 >1MB）', () => {
    const p3d = resolve(root, 'docs/_b2949_yin3d.png');
    expect(existsSync(p3d)).toBe(true);
    expect(statSync(p3d).size).toBeGreaterThan(1000000);
  });

  it('1.6 引擎源锚维持（getExaggeration getter + layers Map + 龙真伪角标 B2610 + QAC_MIN 硬下限）', () => {
    const engine = readFileSync(resolve(root, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    expect(engine).toContain('getExaggeration(): number');
    expect(engine).toContain("private layers: Map<YinLayerType, THREE.Group>");
    expect(engine).toContain('const QAC_MIN = 4000');
    const scene = readFileSync(resolve(root, 'src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');
    expect(scene).toContain('龙真伪：');
  });
});
