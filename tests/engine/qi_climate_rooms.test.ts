/**
 * 气场模拟·门窗开口与房间气候源单测（切片 B3）
 *
 * - 门在外墙光栅化后形成完整开口（door 格覆盖门矩形，不再被墙体封死）
 * - 窗口格打通墙体
 * - deriveRoomClimateInlets：厨房→热源（非出气）、卫生间/厕所→污浊出气口
 */
import { describe, it, expect } from 'vitest';
import { rasterizeFloorPlan } from '../../src/engine/fengshui/yang/qi_flow_physics';
import {
  deriveRoomClimateInlets, isWetRoom, isHeatRoom,
} from '../../src/engine/fengshui/qi_simulation/qi_simulation';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

function makePlan(over: Partial<FloorPlan> = {}): FloorPlan {
  return {
    id: 'test-plan',
    name: '测试户型',
    dimensions: { width: 400, height: 300 },
    rooms: [
      { id: 'r1', name: '客厅', type: 'living', x: 0, y: 0, width: 400, height: 300 },
    ],
    doors: [{ x: 190, y: 0, width: 40, height: 12, direction: 'north', isMain: true }],
    windows: [],
    furniture: [],
    ...over,
  } as FloorPlan;
}

describe('rasterizeFloorPlan 门/窗开口', () => {
  it('正例：北墙上的门在墙体光栅化后形成 door 开口（整矩形贯通）', () => {
    const plan = makePlan({
      walls: [
        { id: 'w-top', x1: 0, y1: 0, x2: 400, y2: 0, thickness: 12 },
        { id: 'w-bottom', x1: 0, y1: 300, x2: 400, y2: 300, thickness: 12 },
        { id: 'w-left', x1: 0, y1: 0, x2: 0, y2: 300, thickness: 12 },
        { id: 'w-right', x1: 400, y1: 0, x2: 400, y2: 300, thickness: 12 },
      ],
      doors: [{ x: 180, y: 0, width: 50, height: 14, direction: 'north', isMain: true }],
    });
    const { grid, gridW } = rasterizeFloorPlan(plan);
    // 门矩形覆盖范围（x:180-230 → 格 18-23；y:0-14 → 格 0-1）内应存在 door 格
    let doorCells = 0;
    for (let gy = 0; gy <= 1; gy++) {
      for (let gx = 18; gx < 23 && gx < gridW; gx++) {
        if (grid[gy][gx] === 'door') doorCells += 1;
      }
    }
    expect(doorCells).toBeGreaterThanOrEqual(4);
  });

  it('反例：无门的墙段保持 wall（开口未被误扩散）', () => {
    const plan = makePlan({
      walls: [
        { id: 'w-top', x1: 0, y1: 0, x2: 400, y2: 0, thickness: 12 },
        { id: 'w-bottom', x1: 0, y1: 300, x2: 400, y2: 300, thickness: 12 },
        { id: 'w-left', x1: 0, y1: 0, x2: 0, y2: 300, thickness: 12 },
        { id: 'w-right', x1: 400, y1: 0, x2: 400, y2: 300, thickness: 12 },
      ],
      doors: [{ x: 180, y: 0, width: 50, height: 14, direction: 'north', isMain: true }],
    });
    const { grid } = rasterizeFloorPlan(plan);
    // 门右侧 60px 外的顶墙仍是 wall
    expect(grid[0][30]).toBe('wall');
  });

  it('窗口打通所在墙体细胞', () => {
    const plan = makePlan({
      walls: [
        { id: 'w-top', x1: 0, y1: 0, x2: 400, y2: 0, thickness: 12 },
        { id: 'w-bottom', x1: 0, y1: 300, x2: 400, y2: 300, thickness: 12 },
        { id: 'w-left', x1: 0, y1: 0, x2: 0, y2: 300, thickness: 12 },
        { id: 'w-right', x1: 400, y1: 0, x2: 400, y2: 300, thickness: 12 },
      ],
      windows: [{ id: 'win1', x: 100, y: 0, width: 60, height: 10 }],
    });
    const { grid } = rasterizeFloorPlan(plan);
    // 窗范围内应为 window 格
    expect(grid[0][11]).toBe('window');
  });
});

describe('deriveRoomClimateInlets 房间气候源', () => {
  it('厨房产热源（进气），卫生间/厕所产出气口', () => {
    const plan = makePlan({
      rooms: [
        { id: 'k', name: '厨房', type: 'kitchen', x: 260, y: 20, width: 120, height: 100 },
        { id: 'b', name: '卫生间', type: 'bathroom', x: 20, y: 180, width: 90, height: 90 },
        { id: 't', name: '厕所', type: 'toilet', x: 130, y: 180, width: 80, height: 80 },
      ],
    });
    const inlets = deriveRoomClimateInlets(plan);
    expect(inlets.length).toBe(3);
    const kitchen = inlets.find(i => i.id === 'climate-kitchen-k');
    expect(kitchen).toBeDefined();
    expect(kitchen!.isOutlet).toBe(false);
    expect(isHeatRoom('kitchen')).toBe(true);
    const bath = inlets.find(i => i.id === 'climate-wet-b');
    const toilet = inlets.find(i => i.id === 'climate-wet-t');
    expect(bath?.isOutlet).toBe(true);
    expect(toilet?.isOutlet).toBe(true);
    expect(isWetRoom('bathroom')).toBe(true);
    expect(isWetRoom('toilet')).toBe(true);
  });

  it('反例：无厨卫房间返回空数组', () => {
    expect(deriveRoomClimateInlets(makePlan())).toEqual([]);
  });
});
