/**
 * 风场全屋覆盖回归测试（需求1）
 *
 * 验证降级栅格（无 walls 数据）修复后：
 * 1. inferInteriorOpenings 对相邻房间至少产出一个开口、外墙不开口；
 * 2. 每套预设户型 simulateQiFlow 的流线覆盖 ≥80% 房间（每房间至少一个路径点落入）；
 * 3. 走廊引导/分支流线条数 ≥ 房间数−1（每个连通房间有引导流线）；
 * 4. CFD 兜底 generateCFDData 的 streamlines 覆盖 ≥60% 房间。
 */
import { describe, it, expect, vi } from 'vitest';
import { simulateQiFlow, inferInteriorOpenings } from '../../src/engine/fengshui/yang/qi_flow_physics';
import { generateCFDData } from '../../src/components/visualizations/CFDOverlay';
import { PRESET_FLOORPLANS } from '../../src/data/preset_floorplans';

vi.setConfig({ testTimeout: 60000 });

type Rect = { x: number; y: number; width: number; height: number };

/** 点是否落入矩形（含 margin 容差） */
function pointInRect(px: number, py: number, r: Rect, margin = 10): boolean {
  return px >= r.x - margin && px <= r.x + r.width + margin
    && py >= r.y - margin && py <= r.y + r.height + margin;
}

describe('inferInteriorOpenings — 共享墙开口推断', () => {
  it('相邻房间对至少产出一个开口（共享边中点）', () => {
    // 两房间左右紧贴、占满户型（无自由空间）→ 走共享墙逻辑
    const rooms = [
      { x: 0, y: 0, width: 400, height: 600 },
      { x: 400, y: 0, width: 400, height: 600 },
    ];
    const openings = inferInteriorOpenings(rooms, [], { width: 800, height: 600 });
    expect(openings.length).toBeGreaterThanOrEqual(1);
    // 开口应落在共享边 x=400 附近
    expect(openings.some(o => Math.abs(o.x - 400) < 20)).toBe(true);
  });

  it('外墙边不开口（所有开口严格位于户型内部）', () => {
    for (const fp of PRESET_FLOORPLANS) {
      const dims = fp.dimensions;
      const openings = inferInteriorOpenings(fp.rooms, fp.doors, dims);
      for (const o of openings) {
        expect(o.x, `${fp.id} 开口 x 越界`).toBeGreaterThan(2);
        expect(o.x, `${fp.id} 开口 x 越界`).toBeLessThan(dims.width - 2);
        expect(o.y, `${fp.id} 开口 y 越界`).toBeGreaterThan(2);
        expect(o.y, `${fp.id} 开口 y 越界`).toBeLessThan(dims.height - 2);
      }
    }
  });

  it('走道（自由空间）边优先于房间-房间开口', () => {
    // 单房间 + 大量走道自由空间：开口应开向走道
    const rooms = [{ x: 100, y: 100, width: 200, height: 200 }];
    const openings = inferInteriorOpenings(rooms, [], { width: 800, height: 600 });
    expect(openings.length).toBeGreaterThanOrEqual(1);
    // 开口在房间某条边的中点上
    const r = rooms[0];
    const onEdge = openings.some(o =>
      (Math.abs(o.y - (r.y + r.height)) < 2 && Math.abs(o.x - (r.x + r.width / 2)) < 2) ||
      (Math.abs(o.y - r.y) < 2 && Math.abs(o.x - (r.x + r.width / 2)) < 2) ||
      (Math.abs(o.x - (r.x + r.width)) < 2 && Math.abs(o.y - (r.y + r.height / 2)) < 2) ||
      (Math.abs(o.x - r.x) < 2 && Math.abs(o.y - (r.y + r.height / 2)) < 2)
    );
    expect(onEdge).toBe(true);
  });

  it('真实 door 落在边上时不重复开口', () => {
    const rooms = [{ x: 100, y: 100, width: 200, height: 200 }];
    // 门正好在南边中点
    const doors = [{ x: 190, y: 295, width: 20, height: 10 }];
    const withDoor = inferInteriorOpenings(rooms, doors, { width: 800, height: 600 });
    const withoutDoor = inferInteriorOpenings(rooms, [], { width: 800, height: 600 });
    expect(withDoor.length).toBeLessThanOrEqual(withoutDoor.length);
  });
});

describe('simulateQiFlow — 预设户型全屋流线覆盖', () => {
  for (const fp of PRESET_FLOORPLANS) {
    it(`[${fp.id}] ${fp.name}: 流线覆盖 ≥80% 房间`, () => {
      const result = simulateQiFlow(fp, '子', '午');
      expect(result.paths.length).toBeGreaterThan(0);

      const covered = fp.rooms.filter(room =>
        result.paths.some(p => p.points.some(pt => pointInRect(pt.x, pt.y, room)))
      );
      const ratio = covered.length / fp.rooms.length;
      expect(
        ratio,
        `${fp.name} 覆盖 ${covered.length}/${fp.rooms.length}，未覆盖: ${fp.rooms.filter(r => !covered.includes(r)).map(r => r.name).join(',')}`
      ).toBeGreaterThanOrEqual(0.8);
    });

    it(`[${fp.id}] ${fp.name}: 引导/分支流线条数 ≥ 房间数−1`, () => {
      const result = simulateQiFlow(fp, '子', '午');
      const branchCount = result.paths.filter(p => p.type === 'branch').length;
      expect(branchCount).toBeGreaterThanOrEqual(fp.rooms.length - 1);
    });
  }

  it('路径总量受预算控制（不爆炸）', () => {
    for (const fp of PRESET_FLOORPLANS) {
      const result = simulateQiFlow(fp, '子', '午');
      // 主/反向追踪各封顶 60，加走廊引导（≤门数×房间数），总量应远低于 200
      expect(result.paths.length, `${fp.id} 路径爆炸`).toBeLessThanOrEqual(200);
    }
  });
});

describe('generateCFDData — CFD 兜底流线覆盖', () => {
  for (const fp of PRESET_FLOORPLANS) {
    it(`[${fp.id}] ${fp.name}: streamlines 覆盖 ≥60% 房间`, () => {
      const cfd = generateCFDData(fp, '子', '午');
      expect(cfd.wind).toBeDefined();
      const streamlines = cfd.wind!.streamlines;
      expect(streamlines.length).toBeGreaterThan(0);

      const covered = fp.rooms.filter(room =>
        streamlines.some(s => s.points.some(pt => pointInRect(pt.x, pt.y, room, 15)))
      );
      const ratio = covered.length / fp.rooms.length;
      expect(
        ratio,
        `${fp.name} CFD 覆盖 ${covered.length}/${fp.rooms.length}`
      ).toBeGreaterThanOrEqual(0.6);
    });
  }
});
