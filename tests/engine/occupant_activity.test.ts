import { describe, it, expect } from 'vitest';
import {
  generateOccupantHeat,
  generateCustomerFlowPaths,
  ROOM_ACTIVITY_WEIGHTS,
} from '../../src/engine/fengshui/yang/occupant_activity';
import { rasterizeFloorPlan } from '../../src/engine/fengshui/yang/qi_flow_physics';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

// ═══════════════════════════════════════
// 测试用户型构造器
// ═══════════════════════════════════════

/** 住宅：左客厅 + 右上卫生间 + 右下卧室，西侧主门入客厅 */
function homePlan(): FloorPlan {
  return {
    id: 'home',
    name: '测试住宅',
    rooms: [
      { id: 'living', name: '客厅', type: 'living', x: 0, y: 0, width: 200, height: 300 },
      { id: 'bath', name: '卫生间', type: 'bathroom', x: 200, y: 0, width: 200, height: 150 },
      { id: 'bed', name: '卧室', type: 'bedroom', x: 200, y: 150, width: 200, height: 150 },
    ],
    doors: [
      { x: 0, y: 150, width: 20, height: 10, direction: 'west', isMain: true },
      { x: 200, y: 70, width: 20, height: 10, direction: 'east' },
      { x: 200, y: 220, width: 20, height: 10, direction: 'east' },
    ],
    dimensions: { width: 400, height: 300 },
    orientation: 0,
  };
}

/** 门店：大厅 + 右下收银 + 左上仓库，南侧入口；中部一段隔墙制造绕行 */
function storePlan(): FloorPlan {
  return {
    id: 'store',
    name: '测试门店',
    rooms: [
      { id: 'hall', name: '零售大厅', type: 'hall', x: 0, y: 0, width: 400, height: 300 },
      { id: 'cash', name: '收银区', type: 'cashier', x: 300, y: 200, width: 100, height: 100 },
      { id: 'wh', name: '仓库', type: 'warehouse', x: 0, y: 0, width: 100, height: 80 },
    ],
    doors: [
      { x: 180, y: 290, width: 40, height: 10, direction: 'south', isMain: true },
    ],
    // 显式墙体（跳过房间边界推断墙）：中央一段竖向隔墙，动线需绕行
    walls: [
      { id: 'w1', x1: 200, y1: 0, x2: 200, y2: 160, thickness: 12 },
    ],
    dimensions: { width: 400, height: 300 },
    orientation: 0,
  };
}

/** 在热力网格中取某矩形区域（像素坐标）的平均热力 */
function avgHeatIn(
  result: ReturnType<typeof generateOccupantHeat>,
  x: number, y: number, w: number, h: number
): number {
  const { grid, cellSize, rows, cols } = result;
  let sum = 0, n = 0;
  const x1 = Math.floor(x / cellSize), y1 = Math.floor(y / cellSize);
  const x2 = Math.min(cols - 1, Math.floor((x + w) / cellSize));
  const y2 = Math.min(rows - 1, Math.floor((y + h) / cellSize));
  for (let gy = y1; gy <= y2; gy++) {
    for (let gx = x1; gx <= x2; gx++) {
      sum += grid[gy][gx]; n++;
    }
  }
  return n > 0 ? sum / n : 0;
}

/** 在热力网格中取某矩形区域（像素坐标）的峰值热力 */
function maxHeatIn(
  result: ReturnType<typeof generateOccupantHeat>,
  x: number, y: number, w: number, h: number
): number {
  const { grid, cellSize, rows, cols } = result;
  let max = 0;
  const x1 = Math.floor(x / cellSize), y1 = Math.floor(y / cellSize);
  const x2 = Math.min(cols - 1, Math.floor((x + w) / cellSize));
  const y2 = Math.min(rows - 1, Math.floor((y + h) / cellSize));
  for (let gy = y1; gy <= y2; gy++) {
    for (let gx = x1; gx <= x2; gx++) {
      if (grid[gy][gx] > max) max = grid[gy][gx];
    }
  }
  return max;
}

describe('人气模型 - 活动热力 generateOccupantHeat', () => {
  it('住宅：客厅热力峰值高于卫生间（内部平均热力比较）', () => {
    const heat = generateOccupantHeat(homePlan());
    // 取房间内部（缩进 30px 避开墙带）
    const living = avgHeatIn(heat, 30, 30, 140, 240);
    const bath = avgHeatIn(heat, 240, 20, 130, 100);
    expect(living).toBeGreaterThan(bath);
    // 权重语义：客厅 0.9 > 卧室 0.6 > 卫生间 0.3
    const bed = avgHeatIn(heat, 240, 180, 130, 100);
    expect(bed).toBeGreaterThan(bath);
    expect(ROOM_ACTIVITY_WEIGHTS.living).toBeGreaterThan(ROOM_ACTIVITY_WEIGHTS.bathroom);
  });

  it('门店：收银区热力高于仓库，且全网格归一化至 [0,1] 且峰值=1', () => {
    const heat = generateOccupantHeat(storePlan());
    const cash = avgHeatIn(heat, 320, 220, 60, 60);
    const wh = avgHeatIn(heat, 20, 15, 60, 45);
    expect(cash).toBeGreaterThan(wh);

    let max = 0;
    for (const row of heat.grid) {
      for (const v of row) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
        if (v > max) max = v;
      }
    }
    expect(max).toBeCloseTo(1, 5);
  });

  it('墙体细胞热力恒为 0（人不在墙里活动）', () => {
    const plan = storePlan();
    const heat = generateOccupantHeat(plan);
    const { grid: cells } = rasterizeFloorPlan(plan);
    for (let gy = 0; gy < heat.rows; gy++) {
      for (let gx = 0; gx < heat.cols; gx++) {
        if (cells[gy][gx] === 'wall') expect(heat.grid[gy][gx]).toBe(0);
      }
    }
  });

  it('入口附近存在高热斑（人人必经权重 1.0 = 全局峰值）', () => {
    const heat = generateOccupantHeat(storePlan());
    // 南侧主门 (180-220, 290) 附近：热斑峰值应为全局最高（归一化后 ≈1）
    const entrancePeak = maxHeatIn(heat, 160, 240, 80, 55);
    expect(entrancePeak).toBeGreaterThanOrEqual(0.95);
    const farCornerPeak = maxHeatIn(heat, 20, 100, 40, 40); // 隔墙左侧远角（仅大厅底热+过路热带）
    expect(entrancePeak).toBeGreaterThan(farCornerPeak);
  });
});

describe('人气模型 - 顾客动线 generateCustomerFlowPaths', () => {
  it('门店：生成入口→收银的动线，且路径不穿墙', () => {
    const plan = storePlan();
    const paths = generateCustomerFlowPaths(plan);
    expect(paths.length).toBeGreaterThan(0);

    // 收银动线为 main 类型，终点应落在收银区内
    const mainPath = paths.find(p => p.type === 'main');
    expect(mainPath).toBeDefined();
    const last = mainPath!.points[mainPath!.points.length - 1];
    expect(last.x).toBeGreaterThanOrEqual(290);
    expect(last.y).toBeGreaterThanOrEqual(190);

    // 所有路径点不落在墙体细胞
    const { grid: cells, cellSize } = rasterizeFloorPlan(plan);
    for (const path of paths) {
      for (const p of path.points) {
        const gx = Math.floor(p.x / cellSize);
        const gy = Math.floor(p.y / cellSize);
        expect(cells[gy][gx]).not.toBe('wall');
      }
    }
  });

  it('动线为 QiFlowPath 兼容结构：points/speeds/intensities 等长且速度递减', () => {
    const paths = generateCustomerFlowPaths(storePlan());
    for (const path of paths) {
      expect(path.speeds.length).toBe(path.points.length);
      expect(path.intensities.length).toBe(path.points.length);
      // 入口快、深处慢
      expect(path.speeds[0]).toBeGreaterThan(path.speeds[path.speeds.length - 1]);
    }
  });

  it('住宅户型（无门店房间）降级为入口→客厅/餐厅动线', () => {
    const paths = generateCustomerFlowPaths(homePlan());
    expect(paths.length).toBeGreaterThan(0);
    // 终点落在客厅（x<200）
    const last = paths[0].points[paths[0].points.length - 1];
    expect(last.x).toBeLessThan(210);
  });

  it('无门户型返回空数组（不抛异常）', () => {
    const plan = { ...storePlan(), doors: [] };
    expect(generateCustomerFlowPaths(plan)).toEqual([]);
  });
});
