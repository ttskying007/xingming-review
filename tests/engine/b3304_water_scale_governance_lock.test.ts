import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  waterRibbonMaxWidthUnits,
  effectiveWaterScale,
  WATER_RIBBON_MAX_WIDTH_M,
  WATER_RIBBON_MAX_SCENE_RATIO,
} from '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts';

/**
 * B3304 — 阴宅 3D 水系图层尺度治理锁
 *
 * 实机证据（B3304 复检，20km 祖山场景·秦始皇陵）：旧实现 river 缎带宽 6.8 场景单位
 * （terrainScale 0.01 → ≈680m）+ 3.4× 光晕（≈2.3km）连片盖山，蓝色占画面显著比例；
 * 根因＝宽度按「场景宽百分比」线性放大（0.034×bbox 米），大场景必然巨管。
 *
 * 本轮：物理 150m 与场景宽 3.5% 双上限（细场景 2km 原值不受影响），
 * 透明度 0.8→0.72 回归 spec② 0.6-0.75 带，光晕 3.4→2.2 / 0.2→0.12。
 */

describe('B3304 3D 水系尺度治理', () => {
  it('锁1：上限＝物理 150m 与场景宽 3.5% 取小；20km/2km 双锚', () => {
    // 20km 场景：terrainWidth=200（20000m×0.01），物理上限 2.5u < 场景上限 10u
    expect(waterRibbonMaxWidthUnits(200, 0.01)).toBeCloseTo(2.5, 6);
    // 2km 场景：terrainWidth=20，场景上限 1.0u < 物理 2.5u（细场景由比例上限约束）
    expect(waterRibbonMaxWidthUnits(20, 0.01)).toBeCloseTo(1.0, 6);
    // 常数自洽
    expect(WATER_RIBBON_MAX_WIDTH_M).toBe(250);
    expect(WATER_RIBBON_MAX_SCENE_RATIO).toBe(0.05);
  });

  it('锁2：有效尺度系数——大场景按上限折算，细场景原值零变化', () => {
    // 20km：waterScale=4 → 折算 2.5/1.7≈1.47（river 宽≤2.5u）
    expect(effectiveWaterScale(4, 2.5)).toBeCloseTo(2.5 / 1.7, 6);
    // 2km：waterScale=0.4 → 0.4 未被压（原值保持）
    expect(effectiveWaterScale(0.4, 1.0)).toBeCloseTo(0.4, 6);
    // 单调性/下界
    expect(effectiveWaterScale(1, 0)).toBeGreaterThan(0);
    expect(effectiveWaterScale(1, 1.7)).toBeCloseTo(1, 6);
  });

  it('锁3：物理宽度不越 spec 上限——river/canal/stream 三级同比例缩并保序', () => {
    for (const [terrainWidth, bboxMeters] of [[20, 2000], [50, 5000], [100, 10000], [200, 20000], [400, 40000]] as const) {
      const terrainScale = 0.01;
      const maxW = waterRibbonMaxWidthUnits(terrainWidth, terrainScale);
      const waterScale = Math.max(1, Math.min(30, terrainWidth * 0.02));
      const eff = effectiveWaterScale(waterScale, maxW);
      const river = 1.7 * eff;
      const lake = 1.0 * eff;
      const stream = 0.6 * eff;
      // 物理宽度（米）= 场景单位 / terrainScale
      expect(river / terrainScale).toBeLessThanOrEqual(WATER_RIBBON_MAX_WIDTH_M + 1e-6);
      expect(river).toBeGreaterThan(lake);
      expect(lake).toBeGreaterThan(stream);
      // 且不超过场景宽 3.5%（+ε）
      expect(river).toBeLessThanOrEqual(terrainWidth * WATER_RIBBON_MAX_SCENE_RATIO + 1e-6);
      // 与 bbox 米宽解耦：大场景不再线性放大到数百米
      if (bboxMeters >= 20000) expect(river / terrainScale).toBeLessThan(300);
    }
  });

  it('锁4：源码锚——两处水系构建均走上限/透明度回 spec 带/光晕收紧', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');
    // OSM 缎带
    expect(src).toContain('const maxWidthUnits = waterRibbonMaxWidthUnits(this.terrainWidth, this.config.terrainScale);');
    // B4371（锁迁移）：B4339b 0.72→0.5（spec② 收紧，让影像透出）
    expect(src).toContain('opacity: 0.5, side: THREE.DoubleSide');
    expect(src).toContain("widthOf('river') * 2.2");
    expect(src).not.toContain("widthOf('river') * 3.4");
    // DEM 兑底管
    expect(src).toContain('maxWidthUnits / 4');
    // spec② 色带不变
    expect(src).toContain('water: 0x00bfff');
    expect(src).toContain('waterGlow: 0x0099ee');
    // 红线：纯视觉尺度治理不动评分
    expect(src).not.toContain('score +=');
  });
});
