import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord, getElevation, coordToGrid } from '../../src/engine/fengshui/yin/terrain';
// B3929 改名：形家版 → detectWaterMouthSandsExtended（与水法版同名不同义）
import { detectWaterMouthSandsExtended } from '../../src/engine/fengshui/yin/sand_extended';
import type { WaterFeature } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// 辅助：创建合成 DEM 网格
// ═══════════════════════════════════════════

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
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

function setElev(dem: DEMGrid, col: number, row: number, elev: number): void {
  dem.data[row * dem.width + col] = elev;
}

/** 自北向南沿中列的去水水道，水口位于 (mouthCol, mouthRow) */
function makeExitWater(dem: DEMGrid, mouthCol: number, mouthRow: number): WaterFeature {
  const path: [number, number][] = [];
  for (let r = mouthRow - 10; r <= mouthRow; r++) {
    path.push(gridToCoord(dem, mouthCol, r));
  }
  return { direction: '南', distance: 300, flowType: '去水', path };
}

// ═══════════════════════════════════════════
// 水口砂：捍门 / 华表
// ═══════════════════════════════════════════

describe('detectWaterMouthSandsExtended 水口砂识别（形家版）', () => {
  it('水道路径过短（<2点）：返回空数组', () => {
    const dem = createDEM(40, 40, 50);
    const water: WaterFeature = {
      direction: '南', distance: 300, flowType: '去水',
      path: [gridToCoord(dem, 20, 30)],
    };
    const xue = gridToCoord(dem, 20, 10);
    expect(detectWaterMouthSandsExtended(dem, xue, water)).toEqual([]);
  });

  it('全平地形：无任何水口砂检出', () => {
    const dem = createDEM(40, 40, 50);
    const water = makeExitWater(dem, 20, 30);
    const xue = gridToCoord(dem, 20, 10);
    const sands = detectWaterMouthSandsExtended(dem, xue, water);
    expect(sands).toEqual([]);
  });

  it('水口两岸对峙双峰（高差≥15m）：检出捍门', () => {
    const dem = createDEM(40, 40, 50);
    // 南流水口在 (20,30)，东西两岸各置一峰（距 5 格 = 150m，高差 30m）
    setElev(dem, 25, 30, 80);
    setElev(dem, 15, 30, 80);
    const water = makeExitWater(dem, 20, 30);
    const xue = gridToCoord(dem, 20, 10);
    const sands = detectWaterMouthSandsExtended(dem, xue, water);
    expect(sands.some(s => s.kind === 'hanmen')).toBe(true);
    const hanmen = sands.filter(s => s.kind === 'hanmen');
    for (const s of hanmen) {
      expect(s.tone).toBe('auspicious');
      expect(s.relativeHeight).toBeGreaterThanOrEqual(15);
      expect(s.termId).toBeTruthy();
    }
  });

  it('仅单侧高耸峰（高差≥30m）：检出华表而非捍门', () => {
    const dem = createDEM(40, 40, 50);
    setElev(dem, 25, 30, 90); // 仅东岸一峰，高差 40m
    const water = makeExitWater(dem, 20, 30);
    const xue = gridToCoord(dem, 20, 10);
    const sands = detectWaterMouthSandsExtended(dem, xue, water);
    expect(sands.some(s => s.kind === 'huabiao')).toBe(true);
    expect(sands.some(s => s.kind === 'hanmen')).toBe(false);
  });

  it('检出砂体的位置/距离/方位字段完整有效', () => {
    const dem = createDEM(40, 40, 50);
    setElev(dem, 25, 30, 80);
    setElev(dem, 15, 30, 80);
    const water = makeExitWater(dem, 20, 30);
    const xue = gridToCoord(dem, 20, 10);
    const sands = detectWaterMouthSandsExtended(dem, xue, water);
    expect(sands.length).toBeGreaterThan(0);
    for (const s of sands) {
      // 位置应落在 DEM 网格内且高程与 DEM 一致
      const [c, r] = coordToGrid(dem, s.position[0], s.position[1]);
      expect(c).toBeGreaterThanOrEqual(0);
      expect(c).toBeLessThan(dem.width);
      expect(r).toBeGreaterThanOrEqual(0);
      expect(r).toBeLessThan(dem.height);
      expect(Math.abs(getElevation(dem, c, r) - s.elevation)).toBeLessThanOrEqual(1);
      expect(s.distance).toBeGreaterThan(0);
      expect(s.direction).toBeTruthy();
      expect(s.confidence).toBeGreaterThan(0);
      expect(s.confidence).toBeLessThanOrEqual(1);
      expect(s.description.length).toBeGreaterThan(0);
    }
  });
});
