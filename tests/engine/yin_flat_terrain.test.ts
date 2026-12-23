/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * R4 阴宅平原修复测试：
 *  - 平坦 DEM（起伏<10m）判定为 flat 地形，不出现 level=main 的山区龙脉
 *  - 垂直夸张自适应：relief≤30 → 1.0；30-200 线性；≥200 → 2.0
 *  - 平洋龙放宽阈值重试（elevTolerance/minVerifiedPoints 参数化）
 *  - 合成兜底脉标注 synthetic 且非 main
 */

import { describe, it, expect } from 'vitest';
import {
  detectTerrainType,
  extractFlatDragonVeins,
} from '../../src/engine/fengshui/yin/dragon_vein';
import { generateSyntheticDragonVeins } from '../../src/engine/fengshui/yin/index';
import {
  computeDEMRelief,
  adaptiveExaggeration,
} from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import type { WaterFeature } from '../../src/engine/fengshui/types';

/** 构造平坦 DEM：基准 20m + 确定性微起伏（振幅 amp，默认总起伏 <10m） */
function makeFlatDEM(width = 40, height = 40, base = 20, amp = 3): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = base + amp * Math.sin(c * 0.7) * Math.cos(r * 0.5);
    }
  }
  return {
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.05, 39.05],
    resolution: 90,
  };
}

/** 贯穿 DEM 的蜿蜒水系（平洋龙法输入） */
function makeWaterFeature(dem: DEMGrid): WaterFeature {
  const [minLng, minLat, maxLng, maxLat] = dem.bbox;
  const path: [number, number][] = [];
  const steps = 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const lat = minLat + t * (maxLat - minLat);
    const lng = minLng + (0.4 + 0.15 * Math.sin(t * Math.PI * 2)) * (maxLng - minLng);
    path.push([lat, lng]);
  }
  return { direction: '北', distance: 500, flowType: 'river', path };
}

describe('R4 平原地形判定与平洋龙', () => {
  it('起伏<10m 的 DEM 判定为 flat', () => {
    const dem = makeFlatDEM();
    expect(computeDEMRelief(dem)).toBeLessThan(10);
    expect(detectTerrainType(dem)).toBe('flat');
  });

  it('平原无水系时不产生 level=main 的山区龙脉', () => {
    const dem = makeFlatDEM();
    const veins = extractFlatDragonVeins(dem, []);
    expect(veins.every(v => v.level !== 'main')).toBe(true);
  });

  it('放宽阈值重试产出不少于严格模式（elevTolerance/minVerifiedPoints 参数化）', () => {
    const dem = makeFlatDEM();
    const water = makeWaterFeature(dem);
    const strict = extractFlatDragonVeins(dem, [water]);
    const relaxed = extractFlatDragonVeins(dem, [water], { elevTolerance: 5, minVerifiedPoints: 2 });
    expect(relaxed.length).toBeGreaterThanOrEqual(strict.length);
  });

  it('合成兜底脉标注 synthetic 且降级为非 main', () => {
    const dem = makeFlatDEM();
    const veins = generateSyntheticDragonVeins(dem);
    expect(veins.length).toBeGreaterThan(0);
    for (const v of veins) {
      expect(v.synthetic).toBe(true);
      expect(v.level).not.toBe('main');
    }
  });
});

describe('R4 垂直夸张自适应', () => {
  it('平原（relief≤30m）自适应夸张 = 1.8（B1343：用户三轮反馈下限再提 1.5→1.8，对标 1.8x~2.5x）', () => {
    const dem = makeFlatDEM();
    expect(adaptiveExaggeration(computeDEMRelief(dem))).toBe(1.8);
    expect(adaptiveExaggeration(0)).toBe(1.8);
    expect(adaptiveExaggeration(30)).toBe(1.8);
  });

  it('丘陵段 30-200m 线性 1.8→2.5（B1343 上限 2.4→2.5）', () => {
    expect(adaptiveExaggeration(115)).toBeCloseTo(2.15, 5);
    expect(adaptiveExaggeration(64.75)).toBeCloseTo(1.943, 3);
    expect(adaptiveExaggeration(200)).toBeCloseTo(2.5, 5);
  });

  it('山地（relief≥200m）封顶 2.5，异常输入回退 1.8（B1343 立体感测试带）', () => {
    expect(adaptiveExaggeration(200)).toBe(2.5);
    expect(adaptiveExaggeration(1500)).toBe(2.5);
    expect(adaptiveExaggeration(NaN)).toBe(1.8);
    expect(adaptiveExaggeration(Infinity)).toBe(1.8);
  });

  it('computeDEMRelief 跳过 NaN；全 NaN 返回 0', () => {
    const dem = makeFlatDEM(10, 10, 100, 2);
    dem.data[0] = NaN;
    dem.data[5] = Infinity;
    const relief = computeDEMRelief(dem);
    expect(relief).toBeGreaterThan(0);
    expect(relief).toBeLessThan(10);

    const allNaN = makeFlatDEM(4, 4);
    allNaN.data.fill(NaN);
    expect(computeDEMRelief(allNaN)).toBe(0);
  });
});
