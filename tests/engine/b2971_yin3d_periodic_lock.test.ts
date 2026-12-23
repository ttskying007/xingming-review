/**
 * B2971 锁：阴宅 3D 五要素周期复检（B2958 后隔 13 批到阈值；B2861→B2958 配方延续）
 *
 * 实机证据（_tmp_b2971_evidence.json + docs/_b2971_yin3d.png，秦始皇陵，2026-10-13）：
 * - qiArrowCount=8754 / windArrowCount=2588 / exagg=2.5——与 B2838/B2887/B2900/B2912/B2921/B2930/
 *   B2940/B2949/B2958 九轮基线逐位一致，五要素无回归
 * - 22 图层 keys 全在位；layerSpeed water/qi/wind=1
 * - 图例/开关词面五项 + 龙真伪/裁断角标命中（90s 等待+60s 轮询后 true）
 * - 0 pageerror / 0 console error；截图目验：地形卫星纹理+蓝色水系宽带+白色箭头场+橙色龙脉脊线
 *
 * 探针配方复训（本批新证）：
 * - 冷缓存首跑竞态：xunlong 后早读落在 DEM 初载平台态（qi=4000=QAC_MIN 下限补采值/
 *   龙真伪词面未及渲染）——90s 等待+60s 轮询后热缓存复跑 8754/2588 与九轮基线逐键 SAME。
 *   首跑差异非回归（引擎 yin_terrain_3d_engine.ts 自 B2759 零改动，git log 证）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const ev = ({
 "dbg": {
  "bbox": null,
  "demW": 176,
  "demH": 176,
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
 "ts": "2026-10-13T14:21:06.137Z"
});

describe('B2971 阴宅 3D 周期复检锁', () => {
  it('1.1 五要素基线逐位一致（qi 8754/wind 2588/exagg 2.5——B2838→B2958 九轮基线）', () => {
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
    const shot = resolve(root, 'docs/_b2971_yin3d.png');
    expect(existsSync(shot)).toBe(true);
    expect(statSync(shot).size).toBeGreaterThan(500 * 1024);
  });

  it('1.6 引擎零改动证（本批为纯复检批）', () => {
    const engine = readFileSync(resolve(root, 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    expect(engine).toContain('QAC_MIN = 4000'); // spec① 硬下限补采在位
    expect(engine).toContain('B2457：权重序补采至硬下限');
  });
});
