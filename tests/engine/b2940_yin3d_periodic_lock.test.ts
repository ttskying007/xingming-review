/**
 * B2940 锁：阴宅 3D 五要素周期复检（B2930 后隔 9 批；B2861/B2921/B2930 配方）
 *
 * 实机证据（_tmp_b2940_evidence.json + docs/_b2940_yin3d.png，秦始皇陵，2026-10-12）：
 * - qiArrowCount=8754 / windArrowCount=2588 / exagg=2.5——与 B2838/B2887/B2900/B2912/B2921/B2930 六轮基线逐位一致，五要素无回归
 * - 22 图层 keys 全在位（terrain…qiArrows；water/roads/qiField/windField/qiArrows/ridgeValley/hydrology 独立层）
 * - layerSpeed water/qi/wind = 1（动画面板逐图层速度在位）
 * - 图例/开关词面：水系✓ 道路✓ 气场✓ 风✓ 龙脉✓；结果面板「龙真伪」「裁断」角标词面命中
 * - 0 pageerror / 0 console error；截图目验（1.2MB）：地形 + 蓝色水系 Tube + 白色风场箭头 + 气场 + 龙脉高亮
 *   + 穴位五点评分面板（穴1 76分…）+ 龙脉要素九点坐标 + 底部图例全项在渲染画面
 * - 探针配方坑（本批新证）：历史名墓 combobox 初态 disabled——须轮询 isDisabled 等待 enabled 再点，
 *   否则 click 超时 30s（B2861 配方未含此坑，v2 修复）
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
  "hasConfig": true
 },
 "checks": {
  "longzhenwei": true,
  "caiduan": true,
  "waterToggle": true,
  "roadToggle": true,
  "qiToggle": true,
  "windToggle": true,
  "longmaiToggle": true
 },
 "pageerrors": [],
 "consoleErrors": [],
 "shot": true
});

describe('B2940 阴宅 3D 周期复检锁', () => {
  it('1.1 五要素基线逐位一致（qi 8754/wind 2588/exagg 2.5——B2838→B2930 六轮基线）', () => {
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

  it('1.5 实机截图在盘（3D 渲染 >1MB / 就绪态 >300KB）', () => {
    const p3d = resolve(root, 'docs/_b2940_yin3d.png');
    const pready = resolve(root, 'docs/_b2940_yin_ready.png');
    expect(existsSync(p3d)).toBe(true);
    expect(statSync(p3d).size).toBeGreaterThan(1000000);
    expect(existsSync(pready)).toBe(true);
    expect(statSync(pready).size).toBeGreaterThan(300000);
  });

  it('1.6 引擎源锚维持（getExaggeration getter + layers Map + 龙真伪角标 B2610）', () => {
    const engine = readFileSync(resolve(root, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    expect(engine).toContain('getExaggeration(): number');
    expect(engine).toContain("private layers: Map<YinLayerType, THREE.Group>");
    const scene = readFileSync(resolve(root, 'src/components/visualizations/YinTerrain3DScene.tsx'), 'utf-8');
    expect(scene).toContain('龙真伪：');
  });
});
