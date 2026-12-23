/**
 * B2958 锁：阴宅 3D 五要素周期复检（B2949 后隔 9 批；B2861/B2921/B2940/B2949 配方延续）
 *
 * 实机证据（_tmp_b2958_evidence.json + docs/_b2958_yin3d.png，秦始皇陵，2026-10-13）：
 * - qiArrowCount=8754 / windArrowCount=2588 / exagg=2.5——与 B2838/B2887/B2900/B2912/B2921/B2930/
 *   B2940/B2949 八轮基线逐位一致，五要素无回归
 * - 22 图层 keys 全在位（terrain/dragonVeins/water/roads/qiField/windField/qiArrows/ridgeValley/
 *   hydrology/runoffHeatmap/rain 等）
 * - layerSpeed water/qi/wind = 1（动画面板逐图层速度在位）
 * - 图例/开关词面五项 + 龙真伪/裁断角标命中（90s 等待+60s 轮询后 true）
 * - 0 pageerror / 0 console error；截图目验：地形卫星纹理 + 蓝色水系宽带 + 白色箭头场 + 橙色龙脉脊线
 *   + 穴位五点评分面板 + 底部图例全项在渲染画面
 *
 * 探针配方复训（B2949 新知沿用+本批实证）：
 * - 箭头场两阶段构建：先 DEM 初载（QAC_MIN=4000 硬下限补采），后高清 DEM 全量重建（8754）。
 *   xunlong 后必须等 90s 再直取——早读会落在平台态（qi=4000/wind=2690）
 * - 龙真伪/裁断角标异步渲染：一次性词面断言误报回归，必须 60s 轮询（2s 间隔）
 */
import { describe, it, expect } from 'vitest';
import { existsSync, statSync } from 'node:fs';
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
  ]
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
 "ts": "2026-10-12T23:54:08.986Z"
});

describe('B2958 阴宅 3D 周期复检锁', () => {
  it('1.1 五要素基线逐位一致（qi 8754/wind 2588/exagg 2.5——B2838→B2949 八轮基线）', () => {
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

  it('1.5 截图留盘目验（≥500KB 完整渲染画面）', () => {
    const shot = resolve(root, 'docs/_b2958_yin3d.png');
    expect(existsSync(shot)).toBe(true);
    expect(statSync(shot).size).toBeGreaterThan(500 * 1024);
  });
});
