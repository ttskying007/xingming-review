/**
 * B507 守门：玄空元运回卷修正 + 房间方位算法同步（B504 线）
 * ① xuankong.getPeriod 旧公式 2044 回卷 off-by-one（2044 应一运给成二运）
 * ② room_luck_map.pointToPalaceDirection 为 calculateRoomDirection 复制版，
 *    B504 修复后需同步（geo=angle+90，上=北全库约定）
 */
import { describe, it, expect } from 'vitest';
import { getPeriod } from '../../src/engine/fengshui/yang/xuankong';
import { currentYunStar } from '../../src/engine/fengshui/sanyuan_jiuyun';
import { calculateRoomDirection, type FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

describe('B507 玄空元运回卷', () => {
  it('① 表内锚点：2024 九运 / 2043 九运 / 1864 一运', () => {
    expect(getPeriod(2024)).toBe(9);
    expect(getPeriod(2043)).toBe(9);
    expect(getPeriod(1864)).toBe(1);
  });

  it('② 回卷锚点：2044 一运（旧公式给二运）、2064 二运、2084 三运', () => {
    expect(getPeriod(2044)).toBe(1);
    expect(getPeriod(2045)).toBe(1);
    expect(getPeriod(2064)).toBe(2);
    expect(getPeriod(2084)).toBe(3);
  });

  it('③ 与 currentYunStar 全周期一致性（1864-2223 每运界点）', () => {
    for (let y = 1864; y <= 2223; y += 20) {
      expect(getPeriod(y)).toBe(currentYunStar(y).yun);
    }
  });
});

describe('B507 房间方位算法一致性（B504 同步）', () => {
  const plan: FloorPlan = {
    id: 'p', name: 't', orientation: 0,
    dimensions: { width: 100, height: 100 },
    rooms: [
      { id: 'n', name: '上', type: 'bedroom', x: 40, y: 0, width: 20, height: 20 },
      { id: 's', name: '下', type: 'bedroom', x: 40, y: 80, width: 20, height: 20 },
      { id: 'e', name: '右', type: 'living', x: 80, y: 40, width: 20, height: 20 },
    ],
    doors: [], walls: [], windows: [], furniture: [],
  };

  it('上=北 / 下=南 / 右=东（上=北全库约定回归哨兵）', () => {
    expect(calculateRoomDirection(plan.rooms[0], plan)).toBe('正北');
    expect(calculateRoomDirection(plan.rooms[1], plan)).toBe('正南');
    expect(calculateRoomDirection(plan.rooms[2], plan)).toBe('正东');
  });
});
