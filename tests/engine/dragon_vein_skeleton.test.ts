import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  extractDragonSkeleton,
  computeSkeletonTurnPoints,
  selectMainDragonRoute,
  SKELETON_TARGET_SPACING_M,
  SKELETON_MIN_DISPLAY_POINTS,
  SKELETON_MAIN_MAX_POINTS,
} from '../../src/engine/fengshui/yin/dragon_vein';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';

// ═══════════════════════════════════════════
// 辅助（与 dragon_vein_quality.test.ts 同模式）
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
    bbox: [116.0, 39.0, 116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)), 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 沿网格序列生成经纬度路径 */
function gridPath(dem: DEMGrid, cells: [number, number][]): [number, number][] {
  return cells.map(([c, r]) => gridToCoord(dem, c, r));
}

/** 两点间距离（米，与引擎 distMeters 同口径，测试独立实现） */
function distMeters(a: [number, number], b: [number, number]): number {
  const dlng = (b[1] - a[1]) * 111320 * Math.cos(((a[0] + b[0]) / 2) * Math.PI / 180);
  const dlat = (b[0] - a[0]) * 110540;
  return Math.sqrt(dlng * dlng + dlat * dlat);
}

function pathLenMeters(path: [number, number][]): number {
  let len = 0;
  for (let i = 1; i < path.length; i++) len += distMeters(path[i - 1], path[i]);
  return len;
}

/** 合成蜿蜒长脊路径（正弦蜿蜒，100m/点，n 点 ≈ n×100m） */
function windingRidgePath(dem: DEMGrid, n: number, amplitudeCells = 4, periodCells = 24): [number, number][] {
  const cells: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    const c = 2 + k;
    const r = Math.round(12 + amplitudeCells * Math.sin((2 * Math.PI * k) / periodCells));
    cells.push([c, r]);
  }
  return gridPath(dem, cells);
}

describe('A1 骨架混合采样（dragon_vein.extractDragonSkeleton）', () => {
  it('蜿蜒长脊（12km/120 点）显示点数 ≥15 且长度保留率 ≥90%', () => {
    // 高程沿蜿蜒方向起伏（制造极值点）+ 周期峰谷
    const dem = createDEM(140, 30, (_c, r) => 500 + 40 * Math.sin((2 * Math.PI * r) / 8) + (12 - r) * 2, 100);
    const full = windingRidgePath(dem, 120);
    const skeleton = extractDragonSkeleton(full, dem, {
      minPoints: SKELETON_MIN_DISPLAY_POINTS,
      maxPoints: SKELETON_MAIN_MAX_POINTS,
    });
    expect(skeleton.length).toBeGreaterThanOrEqual(15);
    expect(skeleton.length).toBeLessThanOrEqual(SKELETON_MAIN_MAX_POINTS);
    const retention = pathLenMeters(skeleton as [number, number][]) / pathLenMeters(full as [number, number][]);
    expect(retention).toBeGreaterThanOrEqual(0.9);
  });

  it('显示点数按路径长度自适应（800m 间距标定）', () => {
    const dem = createDEM(260, 30, 500, 100);
    // 直脊（无极值）24km/240 点 → 目标 ≈ ceil(24000/800)=30 点
    const full = windingRidgePath(dem, 240, 0, 24);
    const skeleton = extractDragonSkeleton(full, dem, {
      minPoints: SKELETON_MIN_DISPLAY_POINTS,
      maxPoints: SKELETON_MAIN_MAX_POINTS,
    });
    expect(skeleton.length).toBeGreaterThanOrEqual(28);
    expect(skeleton.length).toBeLessThanOrEqual(32);
  });

  it('首尾点保留（太祖端/穴端不丢）', () => {
    const dem = createDEM(140, 30, 500, 100);
    const full = windingRidgePath(dem, 120);
    const skeleton = extractDragonSkeleton(full, dem, { minPoints: 15, maxPoints: 80 });
    expect(skeleton[0][0]).toBeCloseTo(full[0][0], 6);
    expect(skeleton[0][1]).toBeCloseTo(full[0][1], 6);
    const lastF = full[full.length - 1];
    const lastS = skeleton[skeleton.length - 1];
    expect(lastS[0]).toBeCloseTo(lastF[0], 6);
    expect(lastS[1]).toBeCloseTo(lastF[1], 6);
  });
});

describe('A2 骨架转折点（dragon_vein.computeSkeletonTurnPoints）', () => {
  it('锯齿脊转折数量与角度正确（索引指向传入路径）', () => {
    const dem = createDEM(140, 30, 500, 100);
    // 每 8 点折 45° 的锯齿路径
    const cells: [number, number][] = [];
    let c = 2, r = 12, dir = 0;
    for (let k = 0; k < 64; k++) {
      cells.push([c, r]);
      if (dir === 0) { c++; } else { r++; }
      if (k > 0 && k % 8 === 0) dir = dir === 0 ? 1 : 0;
    }
    const path = gridPath(dem, cells);
    const turns = computeSkeletonTurnPoints(path);
    expect(turns.length).toBeGreaterThanOrEqual(6); // 64 点 8 点一折 → ≈7 处
    for (const tp of turns) {
      expect(tp.angleDeg).toBeGreaterThanOrEqual(25);
      expect(tp.index).toBeGreaterThan(0);
      expect(tp.index).toBeLessThan(path.length - 1);
    }
  });

  it('直线脊输出空数组（宁缺毋滥不凑数）', () => {
    const dem = createDEM(60, 30, 500, 100);
    const straight = gridPath(dem, Array.from({ length: 40 }, (_, k) => [2 + k, 12] as [number, number]));
    expect(computeSkeletonTurnPoints(straight)).toEqual([]);
  });
});

describe('A3 主脉路由（dragon_vein.selectMainDragonRoute）', () => {
  const dem = createDEM(300, 300, 500, 100);

  function makeVein(level: 'main' | 'branch', lenM: number, pathFullLen: number) {
    // 直线路径（无折返干扰，纯比长度分）
    const cells: [number, number][] = [];
    const n = Math.round(lenM / 100);
    for (let k = 0; k < n; k++) cells.push([10 + k, 150]);
    const path = gridPath(dem, cells);
    const fullCells: [number, number][] = [];
    const nf = Math.round(pathFullLen / 100);
    for (let k = 0; k < nf; k++) fullCells.push([10 + k, 150]);
    return {
      path,
      pathFull: gridPath(dem, fullCells),
      level,
      strength: 70,
      ridgeContinuity: 0.8,
      sinuosity: 1.1,
      name: level === 'main' ? '主脉' : '支脉',
    };
  }

  it('长主脉（7km）+ 短支脉（3.5km）并存 → 路由选主脉', () => {
    const main = makeVein('main', 7000, 7000);
    const branch = makeVein('branch', 3500, 3500);
    const sel = selectMainDragonRoute([branch as never, main as never], dem);
    expect(sel.vein.name).toBe('主脉');
  });

  it('强蜿蜒主脉骨架化后不被虚假折返惩罚反超（折返罚改全路径口径）', () => {
    // 骨架路径仅 8 点但真实路径 7km：骨架长段直连产生虚假反折角，
    // 折返罚应基于 pathFull（无折返）而非骨架路径
    const sparseCells: [number, number][] = [[10, 150], [40, 120], [70, 180], [100, 120], [130, 180], [160, 120], [190, 180], [210, 150]];
    const skeletonVein = {
      path: gridPath(dem, sparseCells),
      pathFull: gridPath(dem, Array.from({ length: 70 }, (_, k) => [10 + k, 150] as [number, number])),
      level: 'main' as const,
      strength: 75,
      ridgeContinuity: 0.85,
      sinuosity: 1.2,
      name: '蜿蜒主脉',
    };
    const branch = makeVein('branch', 3500, 3500);
    const sel = selectMainDragonRoute([branch as never, skeletonVein as never], dem);
    expect(sel.vein.name).toBe('蜿蜒主脉');
  });
});
