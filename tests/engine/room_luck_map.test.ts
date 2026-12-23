import { describe, it, expect } from 'vitest';
import { computeRoomLuckMap } from '../../src/engine/fengshui/yang/room_luck_map';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

// ═══════════════════════════════════════════
// 辅助：构造四分格户型（400×400，朝向 0=北）
// ═══════════════════════════════════════════

function makePlan(): FloorPlan {
  return {
    id: 'test-plan',
    name: '测试户型',
    dimensions: { width: 400, height: 400 },
    orientation: 0,
    doors: [],
    rooms: [
      { id: 'r1', name: '主卧', type: 'bedroom', x: 0, y: 0, width: 200, height: 200 },
      { id: 'r2', name: '客厅', type: 'living', x: 200, y: 0, width: 200, height: 200 },
      { id: 'r3', name: '厨房', type: 'kitchen', x: 0, y: 200, width: 200, height: 200 },
      { id: 'r4', name: '卫生间', type: 'bathroom', x: 200, y: 200, width: 200, height: 200 },
    ],
  };
}

// ═══════════════════════════════════════════
// 房间级吉凶映射
// ═══════════════════════════════════════════

describe('computeRoomLuckMap 房间级吉凶映射', () => {
  it('子山午向八运宅：逐房间输出完整且分数在合法区间', () => {
    const result = computeRoomLuckMap(makePlan(), {
      sitting: '子', facing: '午', moveInYear: 2015,
    });

    expect(result.chart.period).toBe(8); // 2015 属八运
    expect(result.rooms).toHaveLength(4);
    for (const room of result.rooms) {
      expect(room.score).toBeGreaterThanOrEqual(0);
      expect(room.score).toBeLessThanOrEqual(100);
      expect(room.dominantStars.mountain).toBeGreaterThanOrEqual(1);
      expect(room.dominantStars.mountain).toBeLessThanOrEqual(9);
      expect(room.dominantStars.facing).toBeGreaterThanOrEqual(1);
      expect(room.dominantStars.facing).toBeLessThanOrEqual(9);
      expect(room.advice.length).toBeGreaterThan(0);
      expect(room.direction).toBeTruthy();
    }
    expect(result.bazhai).toBeDefined();
  });

  it('九宫吉凶：8方位+中宫共9项，各项分数 0~100', () => {
    const result = computeRoomLuckMap(makePlan(), {
      sitting: '子', facing: '午', moveInYear: 2015,
    });
    expect(result.directionLuck).toHaveLength(9);
    expect(result.directionLuck.some(d => d.direction === '中')).toBe(true);
    for (const d of result.directionLuck) {
      expect(d.score).toBeGreaterThanOrEqual(0);
      expect(d.score).toBeLessThanOrEqual(100);
      expect(d.mountainStar).toBeGreaterThanOrEqual(1);
      expect(d.mountainStar).toBeLessThanOrEqual(9);
    }
    // 中宫无八宅游年星
    const center = result.directionLuck.find(d => d.direction === '中');
    expect(center?.bazhaiStar).toBeUndefined();
  });

  it('跨宫房间：各宫面积权重之和≈1', () => {
    const result = computeRoomLuckMap(makePlan(), {
      sitting: '子', facing: '午', moveInYear: 2015,
    });
    for (const room of result.rooms) {
      const sum = Object.values(room.directionWeights)
        .reduce((s, w) => s + (w ?? 0), 0);
      expect(Math.abs(sum - 1)).toBeLessThan(0.01);
    }
  });

  it('外部传入已排飞星盘时直接采用（不重新排盘）', () => {
    const first = computeRoomLuckMap(makePlan(), {
      sitting: '子', facing: '午', moveInYear: 2015,
    });
    const second = computeRoomLuckMap(makePlan(), {
      sitting: '子', facing: '午', moveInYear: 2015, chart: first.chart,
    });
    expect(second.chart).toBe(first.chart);
    expect(second.rooms).toHaveLength(4);
  });

  it('无效房间（零面积）被跳过', () => {
    const plan = makePlan();
    plan.rooms.push({ id: 'r5', name: '空房', type: 'storage', x: 0, y: 0, width: 0, height: 100 });
    const result = computeRoomLuckMap(plan, {
      sitting: '子', facing: '午', moveInYear: 2015,
    });
    expect(result.rooms.find(r => r.roomId === 'r5')).toBeUndefined();
    expect(result.rooms).toHaveLength(4);
  });
});
