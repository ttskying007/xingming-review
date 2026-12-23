/**
 * W11 以水定龙回溯链测试：
 *  - extractWaterSystem 水道从真正源头开始（上游回溯链补全，消除源头段缺失）
 *  - extractFlatDragonVeins 水龙携带 chainLinks 链式追溯衔接节点
 */

import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { extractFlatDragonVeins } from '../../src/engine/fengshui/yin/dragon_vein';
import { extractWaterSystem } from '../../src/engine/fengshui/yin/water_method';
import type { WaterFeature } from '../../src/engine/fengshui/types';

/** 构造 DEM（与 dragon_vein_quality.test.ts 同模式，bbox 按 cos(39°) 曲率修正） */
function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)), 39.0 + height * resolution / 110540],
    resolution,
  };
}

describe('W11 以水定龙回溯链（extractWaterSystem 上游回溯）', () => {
  it('水道从真正源头开始：起点为扫描命中的首个高汇水格，回溯链补全上游段', () => {
    const dem = createDEM(40, 40, 20, 90);
    // 沿主对角线构造河道：汇水自源头 (5,5)=10 向下游 (35,35)=430 单调递增。
    // 阈值 threshold = max(50, 40*40*0.015=24) = 50 → 扫描首个命中格为 (8,8)=52；
    // 若无上游回溯，水道将从 (8,8) 起步、源头段 (5,5)-(7,7) 整体缺失。
    const flowAcc = new Float32Array(dem.width * dem.height);
    for (let i = 5; i <= 35; i++) {
      flowAcc[i * dem.width + i] = 10 + (i - 5) * 14;
    }

    const features = extractWaterSystem(flowAcc, dem);
    expect(features.length).toBeGreaterThan(0);

    const head = features[0].path?.[0];
    expect(head).toBeDefined();
    // 回溯链应到达源头 (5,5)，而非扫描命中的首个高汇水格 (8,8)
    const [srcLat, srcLng] = gridToCoord(dem, 5, 5);
    expect(Math.abs(head[0] - srcLat)).toBeLessThan(1e-6);
    expect(Math.abs(head[1] - srcLng)).toBeLessThan(1e-6);
  });

  it('回溯链步数有界：孤立高汇水格（无上下游邻居）不越界、不崩溃', () => {
    const dem = createDEM(40, 40, 20, 90);
    // 单格高汇水：路径长度 <3 被 extractWaterSystem 过滤，且不抛异常（防御路径覆盖）
    const flowAcc = new Float32Array(dem.width * dem.height);
    flowAcc[20 * dem.width + 20] = 200;

    const features = extractWaterSystem(flowAcc, dem);
    expect(features.length).toBe(0);
  });
});

describe('W11 水龙链式追溯衔接节点（chainLinks）', () => {
  it('extractFlatDragonVeins 产出的水龙携带 chainLinks（溯源段代表节点）', () => {
    const dem = createDEM(80, 80, (c, r) => 50 + Math.sin(c / 8) * 3 + Math.sin(r / 10) * 2);
    const path: [number, number][] = [];
    for (let i = 0; i < 40; i++) {
      path.push(gridToCoord(dem, 20 + Math.round(Math.sin(i / 5) * 6), 10 + i));
    }
    const water: WaterFeature = { direction: '南', distance: 500, flowType: '河', path };
    const veins = extractFlatDragonVeins(dem, [water]);
    const waterDragons = veins.filter(v => v.veinType === '水龙' && v.strength > 40);
    expect(waterDragons.length).toBeGreaterThan(0);

    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    for (const v of waterDragons) {
      expect(v.chainLinks?.length ?? 0).toBeGreaterThanOrEqual(2);
      for (const link of v.chainLinks ?? []) {
        expect(link.lat).toBeGreaterThanOrEqual(minLat);
        expect(link.lat).toBeLessThanOrEqual(maxLat);
        expect(link.lng).toBeGreaterThanOrEqual(minLng);
        expect(link.lng).toBeLessThanOrEqual(maxLng);
        expect(link.elev).toBeGreaterThan(0);
        expect(link.distance).toBeGreaterThan(0);
      }
    }
  });
});
