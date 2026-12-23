import { describe, it, expect } from 'vitest';
import {
  calculateRoomDirection, EIGHT_DIRECTIONS, type FloorPlan,
} from '../../src/engine/fengshui/yang/floorplan_models.ts';
import {
  designResidentialLayout, type RoomDesign,
} from '../../src/engine/fengshui/yang/residential_layout_engine.ts';

/** 100×100 画布，orientation=0；房间均不设 direction（模拟"已录入坐向但房间缺方向字段"） */
function makePlan(): FloorPlan {
  return {
    id: 'p1', name: '测试户型', orientation: 0,
    dimensions: { width: 100, height: 100 },
    rooms: [
      { id: 'master', name: '主卧', type: 'bedroom', x: 40, y: 0, width: 20, height: 20 },
      { id: 'living', name: '客厅', type: 'living', x: 80, y: 40, width: 20, height: 20 },
      { id: 'kitchen', name: '厨房', type: 'kitchen', x: 10, y: 40, width: 20, height: 20 },
    ],
    doors: [], walls: [], windows: [], furniture: [],
  };
}
describe('T2 居家方位回退计算', () => {
  it('calculateRoomDirection：返回值必为 EIGHT_DIRECTIONS 成员，且不同位置方向互异', () => {
    const plan = makePlan();
    const d1 = calculateRoomDirection(plan.rooms[0], plan);
    const d2 = calculateRoomDirection(plan.rooms[1], plan);
    const d3 = calculateRoomDirection(plan.rooms[2], plan);
    for (const d of [d1, d2, d3]) {
      expect(EIGHT_DIRECTIONS).toContain(d);
    }
    // 厨房已移出户型中心(50,50)，三房方位两两互异：主卧(50,10)→正北（B504：上=北全库约定）、客厅(90,50)→正东、厨房(20,50)→正西
    expect(new Set([d1, d2, d3]).size).toBe(3);
    expect(d1).toBe('正北'); // 屏幕上方（y=10 < 中心50）= 北（B504 对拍裁定）
    expect(d2).toBe('正东');
    expect(d3).toBe('正西');
  });

  it('designResidentialLayout：room 无 direction 时回退计算，输出不含 未知', () => {
    const plan = makePlan();
    // 补全必填字段：sitting/facing/moveInYear/ownerBirthYear/ownerGender
    const design = designResidentialLayout(
      {
        floorPlan: plan, favorableElements: ['木'],
        sitting: '子', facing: '午', moveInYear: 2025,
        ownerBirthYear: 1985, ownerGender: 'male',
      },
      // report 传最小占位（schoolResults 为空 → 引擎走默认宫位/八宅分支，不影响方向回退）；
      // 测试不需要完整 FengshuiReport，故以 as never 断言占位
      { schoolResults: [] } as never,
    );
    const rooms = Object.values(design.rooms as Record<string, RoomDesign>);
    expect(rooms.length).toBe(plan.rooms.length);
    for (const r of rooms) {
      expect(r.direction).not.toBe('未知');
      expect(EIGHT_DIRECTIONS).toContain(r.direction);
    }
  });

  it('orientation 偏移参与方向计算（90° 旋转后方位变化）', () => {
    const plan = makePlan();
    const rotated = { ...plan, orientation: 90 };
    const dBase = calculateRoomDirection(plan.rooms[1], plan);
    const dRot = calculateRoomDirection(plan.rooms[1], rotated);
    expect(dBase).not.toBe(dRot);
  });
});
