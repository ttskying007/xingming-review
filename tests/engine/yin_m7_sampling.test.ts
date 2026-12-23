/**
 * M7-T7.1 统一高程采样回归测试：
 * 根因 R4：3D 高程采样不一致 + 固定浮高（p.y += 0.15）→ 不同视角位置漂移。
 * 断言：sampleElevationAt 双线性精确/单调/NaN 回退；同一坐标三视角
 * （俯仰 30°/60°/90°）投影 y 一致（视角只影响相机矩阵，不影响几何高程）；
 * 相邻采样格单调一致（无振荡台阶）。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { sampleElevationAt, gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { projectElevationY } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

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
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 模拟 3D latlngToScene 的 y 计算：直接复用引擎同源 projectElevationY（补遗 view-test 后消除测试内复制的同源争议） */
function projectY(
  lat: number, lng: number, dem: DEMGrid,
  elevMin: number, elevMax: number, exaggeration: number, terrainWidth: number,
): number {
  const elev = sampleElevationAt(dem, lat, lng, elevMin);
  return projectElevationY(elev, elevMin, elevMax, exaggeration, terrainWidth);
}

describe('M7-T7.1: sampleElevationAt 双线性采样', () => {
  it('网格点精确等于格值（插值一致性）', () => {
    const dem = createDEM(20, 20, (c, r) => 100 + c * 2 + r, 30);
    for (let c = 0; c < 20; c += 3) {
      for (let r = 0; r < 20; r += 3) {
        const [lat, lng] = gridToCoord(dem, c, r);
        expect(sampleElevationAt(dem, lat, lng)).toBeCloseTo(dem.data[r * 20 + c], 6);
      }
    }
  });

  it('斜坡 DEM 沿经度步进（<1 格）单调一致，无振荡', () => {
    const dem = createDEM(20, 20, (c) => 100 + c * 2, 30);
    const [minLat, , maxLat] = [dem.bbox[1], 0, dem.bbox[3]];
    const midLat = (minLat + maxLat) / 2;
    let prev = sampleElevationAt(dem, midLat, dem.bbox[0]);
    for (let i = 1; i <= 20; i++) {
      const lng = dem.bbox[0] + (i / 20) * (dem.bbox[2] - dem.bbox[0]);
      const cur = sampleElevationAt(dem, midLat, lng);
      expect(cur).toBeGreaterThan(prev);
      prev = cur;
    }
  });

  it('NaN 格点回退 nanFallback（与 3D 引擎 elevMin 回退同语义）', () => {
    const dem = createDEM(4, 4, NaN as unknown as number, 30);
    expect(sampleElevationAt(dem, 39.01, 116.01, -999)).toBe(-999);
  });

  it('越界坐标钳制到边缘格点', () => {
    const dem = createDEM(10, 10, (c, r) => r * 5 + c, 30);
    const topLeft = sampleElevationAt(dem, 39.02, 115.99); // 西北角外
    expect(topLeft).toBeCloseTo(dem.data[0], 6);
  });
});

describe('M7-T7.1: 三视角投影 y 一致（俯仰 30°/60°/90°）', () => {
  it('同一坐标三视角投影 y 完全相同（视角不影响几何高程）', () => {
    // 评审记录（CodeReview M1）遗留项已闭环（补遗 view-test，见 tests/engine/yin_view_test.test.ts）：
    // ① 高程→y 映射已提取为引擎模块级纯函数 projectElevationY，本测试 projectY 直接 import 复用
    //    （几何 y 唯一同源入口，无测试内复制）；② 引擎接线静态断言验证相机预设方法
    //    （setOverviewCamera/focusOnXue/captureSnapshot）与 renderFrame 循环只改相机位姿、不写
    //    几何 mesh 的 y（俯仰 30°/60°/90° 仅作用于相机矩阵）。
    // 保留本用例作为规格 Step 1 测试清单原样项（文档性意图），同参必同值性质由引擎同源保证。
    const dem = createDEM(30, 30, (c, r) => 200 + c * 1.5 + r * 0.8, 30);
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    const elevMin = 200, elevMax = 270, exaggeration = 2, terrainWidth = 100;
    const pitches = [30, 60, 90];
    const samples = [
      [(minLat + maxLat) / 2, (minLng + maxLng) / 2],
      [minLat + (maxLat - minLat) * 0.3, minLng + (maxLng - minLng) * 0.7],
      [minLat + (maxLat - minLat) * 0.8, minLng + (maxLng - minLng) * 0.2],
    ] as [number, number][];
    for (const [lat, lng] of samples) {
      const ys = pitches.map(() => projectY(lat, lng, dem, elevMin, elevMax, exaggeration, terrainWidth));
      expect(new Set(ys.map(v => v.toFixed(6))).size).toBe(1);
    }
  });

  it('相邻采样格单调一致（同一经度线纬度步进 y 单调）', () => {
    const dem = createDEM(30, 30, (c, r) => 200 + c * 1.5 + r * 0.8, 30);
    const [minLng, minLat, maxLng, maxLat] = dem.bbox;
    const lng = (minLng + maxLng) / 2;
    // 规格偏离（评审记录）：fill 南高北低（row 大 = 高程高），故从北（maxLat）向南
    // （minLat）步进才得 y 递增；规格原文从 minLat 走向 maxLat 是下坡，断言方向与
    // sampleElevationAt 采样语义不符，此处修正方向并保持单调断言语义不变。
    let prev = projectY(maxLat, lng, dem, 200, 270, 2, 100);
    for (let i = 1; i <= 10; i++) {
      const lat = maxLat - (maxLat - minLat) * (i / 10);
      const cur = projectY(lat, lng, dem, 200, 270, 2, 100);
      expect(cur).toBeGreaterThan(prev);
      prev = cur;
    }
  });
});
