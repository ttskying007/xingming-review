import { describe, it, expect } from 'vitest';
import { snapToConstraints, type SnapToConstraintsOptions } from '../../src/components/visualizations/FloorPlanEditor';

// ═══════════════════════════════════════
// 问题3b：snapToConstraints 磁吸约束（纯函数单测）
// - room：任一边与其他房间边距离 < edgeThreshold 时吸附共墙；
//         与画布边距离 < edgeThreshold 时贴边吸附（候选取调整量最小者）。
// - door/window：距墙线 < wallThreshold 时吸附到最近墙线（水平锁 y、垂直锁 x）。
// ═══════════════════════════════════════

function roomOpts(rooms: SnapToConstraintsOptions['rooms'], extra?: Partial<SnapToConstraintsOptions>): SnapToConstraintsOptions {
  return {
    rooms,
    walls: [],
    canvasWidth: 800,
    canvasHeight: 600,
    ...extra,
  };
}

describe('snapToConstraints: room 共边/贴画布吸附', () => {
  it('靠近画布左/上边时贴边吸附', () => {
    const r = snapToConstraints({ x: 5, y: 3, width: 100, height: 50 }, 'room', roomOpts([]));
    expect(r).toEqual({ x: 0, y: 0, snapped: true });
  });

  it('靠近画布右/下边时贴边吸附（右边界 800、下边界 600）', () => {
    const r = snapToConstraints({ x: 700, y: 540, width: 100, height: 50 }, 'room', roomOpts([]));
    expect(r).toEqual({ x: 700, y: 550, snapped: true });
  });

  it('靠近其他房间边时吸附共墙（右侧接缝对齐）', () => {
    const r = snapToConstraints(
      { x: 410, y: 100, width: 100, height: 50 },
      'room',
      roomOpts([{ x: 0, y: 0, width: 400, height: 300 }]),
    );
    expect(r).toEqual({ x: 400, y: 100, snapped: true });
  });

  it('靠近其他房间边时吸附共墙（左侧接缝对齐）', () => {
    const r = snapToConstraints(
      { x: 285, y: 100, width: 100, height: 50 },
      'room',
      roomOpts([{ x: 400, y: 0, width: 400, height: 300 }]),
    );
    // 285+100=385，距 400 差 15 < 20 → 吸附到 300（右边缘 = 400-100）
    expect(r).toEqual({ x: 300, y: 100, snapped: true });
  });

  it('同时接近画布边与其他房间时取调整量最小者', () => {
    // 距画布左 18px（调整 -18），距房间左边 1px（调整 -1）→ 应吸附共边
    const r = snapToConstraints(
      { x: 18, y: 100, width: 100, height: 50 },
      'room',
      roomOpts([{ x: 117, y: 0, width: 400, height: 300 }]),
    );
    expect(r).toEqual({ x: 17, y: 100, snapped: true });
  });

  it('距离超过阈值时不吸附（自定义 edgeThreshold=10）', () => {
    const r = snapToConstraints(
      { x: 15, y: 100, width: 100, height: 50 },
      'room',
      roomOpts([], { edgeThreshold: 10 }),
    );
    expect(r).toEqual({ x: 15, y: 100, snapped: false });
  });

  it('已在墙线上（距离为 0）时不产生位移', () => {
    const r = snapToConstraints(
      { x: 400, y: 0, width: 100, height: 50 },
      'room',
      roomOpts([{ x: 0, y: 0, width: 400, height: 300 }]),
    );
    expect(r.snapped).toBe(false);
    expect(r.x).toBe(400);
  });
});

describe('snapToConstraints: door/window 沿墙线吸附', () => {
  const walls = [
    { x1: 0, y1: 100, x2: 800, y2: 100 }, // 水平墙 y=100
    { x1: 400, y1: 0, x2: 400, y2: 300 }, // 垂直墙 x=400
  ];

  it('门距水平墙 < wallThreshold 时锁 y 吸附', () => {
    const r = snapToConstraints({ x: 100, y: 95, width: 80, height: 10 }, 'door', roomOpts([], { walls }));
    expect(r).toEqual({ x: 100, y: 100, snapped: true });
  });

  it('窗距垂直墙 < wallThreshold 时锁 x 吸附', () => {
    const r = snapToConstraints({ x: 405, y: 120, width: 10, height: 50 }, 'window', roomOpts([], { walls }));
    expect(r).toEqual({ x: 400, y: 120, snapped: true });
  });

  it('多条候选墙线取距离最近者', () => {
    const multi = [...walls, { x1: 0, y1: 90, x2: 800, y2: 90 }]; // 增加 y=90 水平墙
    const r = snapToConstraints({ x: 100, y: 95, width: 80, height: 10 }, 'door', roomOpts([], { walls: multi }));
    // y=95 距 y=100 为 5、距 y=90 为 5，保持先命中者（y=100）
    expect(r.y).toBe(100);
  });

  it('距墙线超过 wallThreshold 时不吸附（自定义 wallThreshold=3）', () => {
    const r = snapToConstraints(
      { x: 100, y: 95, width: 80, height: 10 },
      'door',
      roomOpts([], { walls, wallThreshold: 3 }),
    );
    expect(r).toEqual({ x: 100, y: 95, snapped: false });
  });
});
