/**
 * M3-T3.2 卫星 NDWI 水形因子（F7）红阶段测试
 *
 * 覆盖（spec §5.1 F7）：
 *  - sampleSatelliteIndex：坐标 → NDWI 栅格像元采样（row0=北，与 xue_heatmap 同向）
 *  - satelliteWaterDelta：水口关锁与 NDWI 水体一致 +4 / 枯水 -3 /
 *    无卫星数据/未关锁/采样越界 → 0
 *  - evaluateXuePoint 集成：第 13 参 satCtx 透传，water breakdown 挂"卫星水形(NDWI)"因子
 *
 * 依赖：satellite_index.ts 的 SatelliteIndexResult / sampleSatelliteIndex；
 *       point_selection.ts 的 satelliteWaterDelta / evaluateXuePoint。
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  sampleSatelliteIndex,
  type SatelliteIndexResult,
} from '../../src/engine/fengshui/yin/satellite_index';
import {
  satelliteWaterDelta,
  evaluateXuePoint,
  type ScoreFactor,
} from '../../src/engine/fengshui/yin/point_selection';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { ndwiRampColor } from '../../src/components/visualizations/heatmap_overlay';

// ═══════════════════════════════════════
// 测试辅助
// ═══════════════════════════════════════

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

/** 构造栅格结果（bounds [minLng, minLat, maxLng, maxLat]） */
function makeSatResult(
  grid: number[],
  cols: number,
  rows: number,
  bounds: [number, number, number, number],
): SatelliteIndexResult {
  const g = Float32Array.from(grid);
  let min = NaN, max = NaN, valid = 0;
  for (const v of g) {
    if (Number.isNaN(v)) continue;
    if (valid === 0) { min = v; max = v; }
    else { if (v < min) min = v; if (v > max) max = v; }
    valid++;
  }
  return { grid: g, cols, rows, bounds, min, max, validCount: valid };
}

// ═══════════════════════════════════════
// T3.2a sampleSatelliteIndex 坐标采样
// ═══════════════════════════════════════

describe('sampleSatelliteIndex（坐标 → 栅格像元采样）', () => {
  // 2×2 栅格：row0=北(lat≈1.5)，row1=南(lat≈0.5)；col0=西(lng≈0.5)，col1=东(lng≈1.5)
  const r = makeSatResult([0.6, 0.2, -0.1, 0.4], 2, 2, [0, 0, 2, 2]);

  it('像元中心采样（行主序 row0=北）', () => {
    expect(sampleSatelliteIndex(r, 1.5, 0.5)).toBeCloseTo(0.6, 5);   // 西北像元
    expect(sampleSatelliteIndex(r, 1.5, 1.5)).toBeCloseTo(0.2, 5);   // 东北像元
    expect(sampleSatelliteIndex(r, 0.5, 0.5)).toBeCloseTo(-0.1, 5);  // 西南像元
    expect(sampleSatelliteIndex(r, 0.5, 1.5)).toBeCloseTo(0.4, 5);   // 东南像元
  });

  it('越界坐标 → NaN（不越界访问）', () => {
    expect(sampleSatelliteIndex(r, 3.0, 0.5)).toBeNaN();   // lat 出北界
    expect(sampleSatelliteIndex(r, 1.5, 2.5)).toBeNaN();   // lng 出东界
    expect(sampleSatelliteIndex(r, -1.0, 0.5)).toBeNaN();  // lat 出南界
  });
});

// ═══════════════════════════════════════
// T3.2b satelliteWaterDelta F7 纯函数
// ═══════════════════════════════════════

describe('satelliteWaterDelta（F7：水口关锁 × NDWI 一致性）', () => {
  // 水口位于 (lat=0.5, lng=0.5)，栅格 bounds [0,0,2,2] 内 → 西南像元 -0.1
  // 另一栅格整体水体 0.6（覆盖水口）
  const waterAtGate = makeSatResult([0.6, 0.2, 0.6, 0.4], 2, 2, [0, 0, 2, 2]);   // 水口 0.6 > 阈值
  const dryAtGate = makeSatResult([0.6, 0.2, -0.2, 0.4], 2, 2, [0, 0, 2, 2]);   // 水口 -0.2 枯水
  const marginalDry = makeSatResult([0.6, 0.2, 0.05, 0.4], 2, 2, [0, 0, 2, 2]); // 水口 0.05 ≤ 阈值 枯水
  const remoteGrid = makeSatResult([0.6, 0.2, 0.6, 0.4], 2, 2, [10, 10, 12, 12]); // 栅格不覆盖水口

  it('关锁 + NDWI 水体（>阈值）→ +4（关锁与卫星一致）', () => {
    expect(satelliteWaterDelta({ isLocked: true, position: [0.5, 0.5] }, waterAtGate)).toBe(4);
  });

  it('关锁 + NDWI 枯水（<0）→ -3', () => {
    expect(satelliteWaterDelta({ isLocked: true, position: [0.5, 0.5] }, dryAtGate)).toBe(-3);
  });

  it('关锁 + NDWI 边界枯水（≤阈值 0.1）→ -3', () => {
    expect(satelliteWaterDelta({ isLocked: true, position: [0.5, 0.5] }, marginalDry)).toBe(-3);
  });

  it('未关锁 + NDWI 水体 → 0（F7 仅在水口关锁场景生效）', () => {
    expect(satelliteWaterDelta({ isLocked: false, position: [0.5, 0.5] }, waterAtGate)).toBe(0);
  });

  it('关锁但栅格不覆盖水口（采样 NaN）→ 0（卫星数据无效不惩罚）', () => {
    expect(satelliteWaterDelta({ isLocked: true, position: [0.5, 0.5] }, remoteGrid)).toBe(0);
  });

  it('无卫星数据（null/undefined）→ 0', () => {
    expect(satelliteWaterDelta({ isLocked: true, position: [0.5, 0.5] }, null)).toBe(0);
    expect(satelliteWaterDelta({ isLocked: true, position: [0.5, 0.5] }, undefined)).toBe(0);
  });
});

// ═══════════════════════════════════════
// T3.2c evaluateXuePoint 集成（第 13 参 satCtx 透传）
// ═══════════════════════════════════════

/** 碗形 DEM：中心 (15,15) 低、四周单调升高 → 任意方向水口两侧山高 >10m，关锁必然成立 */
function bowlDEM(): DEMGrid {
  return createDEM(31, 31, (c, r) => 200 + 30 * Math.hypot(c - 15, r - 15), 30);
}

/** 去水方向 '午'（195°），path 直线（≥5 点满足水形检测不抛错） */
function makeWaterExit(dem: DEMGrid) {
  const [lat0, lng0] = gridToCoord(dem, 15, 15);
  const [lat1, lng1] = gridToCoord(dem, 15, 30);
  const path: Array<[number, number]> = [];
  for (let i = 0; i <= 5; i++) {
    path.push([lat0 + (lat1 - lat0) * i / 5, lng0 + (lng1 - lng0) * i / 5]);
  }
  return {
    id: 'w1', name: '去水', flowType: '去水', direction: '午',
    distance: 900, path,
  } as const;
}

describe('evaluateXuePoint 集成（satCtx 透传）', () => {
  it('satCtx=null：water breakdown 不含"卫星水形(NDWI)"因子（向后兼容）', () => {
    const dem = bowlDEM();
    const [lat, lng] = gridToCoord(dem, 15, 15);
    const p = evaluateXuePoint(dem, [lat, lng], [], [makeWaterExit(dem)], 180);
    const factors = p.scoreBreakdowns.water?.factors ?? [];
    expect(factors.some(f => f.name === '卫星水形(NDWI)')).toBe(false);
  });

  it('satCtx 覆盖水口且水体：water breakdown 含 F7 因子 contribution=+4', () => {
    const dem = bowlDEM();
    const [lat, lng] = gridToCoord(dem, 15, 15);
    // NDWI 栅格覆盖 DEM 全域，整体水体（水口采样必 > 阈值）
    const sat = makeSatResult(
      new Array(64 * 64).fill(0.6),
      64, 64,
      [dem.bbox[0], dem.bbox[1], dem.bbox[2], dem.bbox[3]],
    );
    const p = evaluateXuePoint(dem, [lat, lng], [], [makeWaterExit(dem)], 180, undefined, undefined, '综合', undefined, undefined, undefined, undefined, sat);
    const factors = p.scoreBreakdowns.water?.factors ?? [];
    const f7 = factors.find(f => f.name === '卫星水形(NDWI)') as ScoreFactor | undefined;
    expect(f7).toBeDefined();
    expect(f7!.contribution).toBe(4);
    // 关锁加分因子仍在（水口关锁 +15 与 F7 并存）
    expect(factors.some(f => f.name === '水口关锁' && f.contribution === 15)).toBe(true);
  });
});

// ═══════════════════════════════════════
// T3.2d 卫星指数叠加渲染（spec §6.1：NDWI 栅格 → ImageOverlay 色带）
// ═══════════════════════════════════════

describe('ndwiRampColor（NDWI 水/陆专用色带，固定 [-1,1] 值域）', () => {
  it('干燥陆地（-1.0）→ 沙土棕', () => {
    expect(ndwiRampColor(-1.0)).toEqual([139, 90, 43]);
  });

  it('湿润过渡（0.0）→ 植被绿（水陆分界）', () => {
    expect(ndwiRampColor(0.0)).toEqual([110, 170, 100]);
  });

  it('水体阈值 0.1 → 蓝（与 NDWI_WATER_THRESHOLD 语义一致）', () => {
    const [r, g, b] = ndwiRampColor(0.1);
    expect(b).toBeGreaterThan(r);
    expect(b).toBeGreaterThan(g);
  });

  it('深水（1.0）→ 深蓝', () => {
    expect(ndwiRampColor(1.0)).toEqual([15, 50, 140]);
  });

  it('输入越界钳制（不抛异常）', () => {
    const lo = ndwiRampColor(-3.0);
    const hi = ndwiRampColor(3.0);
    expect(lo).toEqual([139, 90, 43]);   // 钳制到 -1 端
    expect(hi).toEqual([15, 50, 140]);   // 钳制到 +1 端
  });
});
