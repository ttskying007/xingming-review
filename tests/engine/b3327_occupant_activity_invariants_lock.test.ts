import { describe, it, expect } from 'vitest';
import {
  generateOccupantHeat,
  generateCustomerFlowPaths,
  ROOM_ACTIVITY_WEIGHTS,
} from '../../src/engine/fengshui/yang/occupant_activity.ts';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

/**
 * B3327 — 门店/住宅「人气」模型数值不变量锁（B3326 数值级延伸）
 *
 * B3326 只验「人气 tab 可切换、场景不崩」。本批对 `occupant_activity` 做数值约束：
 *  ① 确定性；② 网格维度与 cellSize 契约；③ 热力 ∈ [0,1] 且归一化到 1；
 *  ④ 房间功能权重序（收银 > 大厅 > 仓库）；⑤ 主门热斑显著（≥均值）；
 *  ⑥ 顾客动线：起点在主门附近、点全在户型内、终点落在房间内。
 */

const PLAN: FloorPlan = {
  id: 'p', name: 'test', dimensions: { width: 100, height: 150 }, orientation: 0,
  walls: [
    { id: 'n', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 2 },
    { id: 's', x1: 100, y1: 150, x2: 0, y2: 150, thickness: 2 },
    { id: 'e', x1: 100, y1: 0, x2: 100, y2: 150, thickness: 2 },
    { id: 'w', x1: 0, y1: 150, x2: 0, y2: 0, thickness: 2 },
  ],
  rooms: [
    { id: 'hall', name: '厅', x: 10, y: 20, width: 80, height: 60, type: 'hall' },
    { id: 'cash', name: '收银', x: 10, y: 90, width: 30, height: 25, type: 'cashier' },
    { id: 'store', name: '仓', x: 50, y: 90, width: 40, height: 25, type: 'warehouse' },
  ],
  doors: [{ x: 40, y: 0, width: 20, height: 3, direction: 'south', isMain: true }],
  windows: [],
} as unknown as FloorPlan;

const meanRegion = (grid: number[][], cs: number, x1: number, y1: number, x2: number, y2: number) => {
  let s = 0, n = 0;
  for (let y = Math.floor(y1 / cs); y <= Math.floor(y2 / cs); y++) {
    for (let x = Math.floor(x1 / cs); x <= Math.floor(x2 / cs); x++) {
      const v = grid[y]?.[x];
      if (v != null) { s += v; n++; }
    }
  }
  return n ? s / n : 0;
};

describe('B3327 人气模型数值不变量', () => {
  const h = generateOccupantHeat(PLAN);
  const paths = generateCustomerFlowPaths(PLAN);

  it('锁1：确定性 + 网格契约（rows×cols、cellSize=10）', () => {
    const h2 = generateOccupantHeat(PLAN);
    expect(JSON.stringify(h)).toBe(JSON.stringify(h2));
    expect(h.rows).toBe(15);
    expect(h.cols).toBe(10);
    expect(h.cellSize).toBe(10);
    expect(h.grid.length).toBe(h.rows);
    expect(h.grid[0].length).toBe(h.cols);
  });

  it('锁2：热力 ∈ [0,1]、无 NaN、归一化峰值=1 且非全零', () => {
    const flat = h.grid.flat();
    expect(flat.some((v) => v > 0)).toBe(true);
    expect(Math.max(...flat)).toBe(1);
    for (const v of flat) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });

  it('锁3：功能权重序——收银 > 大厅 > 仓库（区域均值）', () => {
    const cash = meanRegion(h.grid, h.cellSize, 10, 90, 40, 115);
    const hall = meanRegion(h.grid, h.cellSize, 10, 20, 90, 80);
    const wh = meanRegion(h.grid, h.cellSize, 50, 90, 90, 115);
    expect(cash).toBeGreaterThan(hall);
    expect(hall).toBeGreaterThan(wh);
    // 权重表本身可锁（防后续改动悄悄打破语义）
    expect(ROOM_ACTIVITY_WEIGHTS.cashier).toBe(0.9);
    expect(ROOM_ACTIVITY_WEIGHTS.hall).toBe(0.85);
    expect(ROOM_ACTIVITY_WEIGHTS.warehouse).toBe(0.15);
  });

  it('锁4：主门热斑显著（门中心格 ≥ 全网格均值）', () => {
    const flat = h.grid.flat();
    const mean = flat.reduce((a, b) => a + b, 0) / flat.length;
    // 主门 x40-60 / y0-3 → 门中心格
    const doorCell = h.grid[0][Math.floor(50 / h.cellSize)];
    expect(doorCell).toBeGreaterThanOrEqual(mean);
    expect(doorCell).toBeGreaterThan(0.5);
  });

  it('锁5：顾客动线——起点在主门附近、点全在户型内、终点落在房间内', () => {
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) {
      expect(p.points.length).toBeGreaterThan(1);
      const first = p.points[0];
      expect(Math.abs(first.x - 50)).toBeLessThanOrEqual(20);
      expect(first.y).toBeLessThanOrEqual(10);
      for (const pt of p.points) {
        expect(Number.isFinite(pt.x)).toBe(true);
        expect(Number.isFinite(pt.y)).toBe(true);
        expect(pt.x).toBeGreaterThanOrEqual(0);
        expect(pt.x).toBeLessThanOrEqual(100);
        expect(pt.y).toBeGreaterThanOrEqual(0);
        expect(pt.y).toBeLessThanOrEqual(150);
      }
      const last = p.points[p.points.length - 1];
      const inRoom = PLAN.rooms.some((r) =>
        last.x >= r.x && last.x <= r.x + r.width && last.y >= r.y && last.y <= r.y + r.height);
      expect(inRoom).toBe(true);
    }
  });
});
