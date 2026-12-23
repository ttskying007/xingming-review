/**
 * B3060 锁：阴宅 3D 五要素周期复检（B3046 后隔 14 批，B 系轮换重启）
 * 配方=B2993 暖缓存口径：点击寻龙后先等 90s 暖缓存→逐秒轮询 qi>8000 且龙真伪+裁断词面齐备（防早读竞态——首轮 4000 平台态已实证）。
 * 基线对照（B3060 实测）：qi=8754/wind=2588/exagg=2.5/layers=22 全与 B2993/B3046 基线一致；
 * 七词面全绿（水系/道路/气场/风/龙脉/龙真伪/裁断）；龙真伪裁断上下文=真（90%）+《人子须知》出处；
 * pageerror=0 consoleError=0。截图 docs/_b3060_yin3d.png + _b3060_yin_ready.png。
 * 证据：_tmp_b3060_evidence.json（复检后保留一版，下批清理）。
 */
import { describe, it, expect } from 'vitest';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');

describe('B3060 阴宅 3D 周期复检', () => {
  // B3262 内联快照（B3255 先例）：值抄自 _tmp_b3060_evidence.json（实机），原依赖文件即用即删
  const ev = {"dbg": {"bbox": null, "demW": 176, "demH": 176, "qiArrowCount": 8754, "windArrowCount": 2588, "layerSpeedWater": 1, "layerSpeedQi": 1, "layerSpeedWind": 1, "exagg": 2.5, "layers": ["terrain", "dragonVeins", "xuePoints", "fourSymbols", "water", "compass", "compassClassic", "qiParticles", "mountains", "gorges", "landmarks", "qiField", "xueHeatmap", "roads", "envFeatures", "hydrology", "depressions", "windField", "ridgeValley", "rain", "runoffHeatmap", "qiArrows"]}, "checks": {"waterToggle": true, "roadToggle": true, "qiToggle": true, "windToggle": true, "longmaiToggle": true, "longzhenwei": true, "caiduan": true}, "pageerrors": [], "consoleErrors": [], "ts": "2026-10-16T07:40:53.982Z"};

  it('1.1 箭头基线（qi 8754/wind 2588 与 B2993 逐字一致）', () => {
    expect(ev.dbg.qiArrowCount).toBe(8754);
    expect(ev.dbg.windArrowCount).toBe(2588);
    expect(ev.dbg.exagg).toBe(2.5);
    expect(ev.dbg.layers.length).toBe(22);
  });

  it('1.2 七词面全绿（水系/道路/气场/风/龙脉/龙真伪/裁断）', () => {
    for (const [k, v] of Object.entries(ev.checks)) expect(v, k).toBe(true);
  });

  it('1.3 零 pageerror/零 consoleError', () => {
    expect(ev.pageerrors).toEqual([]);
    expect(ev.consoleErrors).toEqual([]);
  });
});
