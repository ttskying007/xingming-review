/**
 * B1158 永久测试：雨幕图层（下落雨滴 + 风驱偏斜，雨天情景可视化闭环）
 *
 * B1130 已有降雨/风场情景，B1133/B1149 联动了径流水滴与水带，但「空中降雨」本身
 * 无可视化——雨天只表现为地面径流。本批新增 rain 图层：雨滴数 ∝ 雨强（iNorm=B1149 同口径）、
 * 终速 9m/s 单值（developer_note 量级）、水平偏斜 = 情景参考风速全量传递（吹向=来向+180°）。
 * 诚实边界：均匀偏斜不逐格采样 speedMs；落地判定用出生点地面高程（1-2s 偏移 ≤10m）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8').replace(/\r\n/g, '\n');

describe('B1158 雨幕图层', () => {
  it('① rain 图层注册：YinLayerType 联合 + initLayers 建组 + 水文重建时随建', () => {
    const src = ENG();
    expect(src).toMatch(/\|\s*'rain'\s+\/\/ B1158/);
    expect(src).toContain(`'roads', 'envFeatures', 'hydrology', 'depressions', 'windField', 'ridgeValley', 'rain',`);
    expect(src).toContain("this.disposeGroup('rain');\n    this.buildRainCurtain();");
  });

  it('② 物理口径锁：雨强 iNorm 同口径（/150）+ 终速 9m/s + 风驱吹向=来向+180°', () => {
    const src = ENG();
    expect(src).toContain('const iNorm = Math.min(1, intensity / 150);');
    expect(src).toContain('projectElevationY(9, 0, relief, exaggeration, this.terrainWidth)');
    expect(src).toContain('((wind.windDirDeg + 180) % 360)');
    // 雨滴数随雨强：60 + 340·iNorm
    expect(src).toContain('Math.round(60 + 340 * iNorm)');
  });

  it('③ 动画接入：updateRainCurtain 在 runFx 块推进 + 连续动画判定含雨幕 + 图层同开同关', () => {
    const src = ENG();
    expect(src).toContain('this.updateRainCurtain(now);');
    expect(src).toContain("this.rainDrops.length > 0 && !!this.layers.get('rain')?.visible");
    // B1158：hydrology 可见性切换时雨幕同步
    expect(src).toContain("if (layer === 'hydrology') {\n      const rain = this.layers.get('rain');");
  });

  it('④ 诚实口径注记在位（developer_note 简化模型/均匀偏斜/出生点地面高程）', () => {
    const src = ENG();
    expect(src).toContain('developer_note 简化模型，非气象预报');
    expect(src).toContain('均匀雨驱偏斜');
    expect(src).toContain('出生点地面高程');
  });
});
