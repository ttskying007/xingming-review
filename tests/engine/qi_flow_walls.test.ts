import { describe, it, expect, vi } from 'vitest';
import { simulateQiFlow, QI_FLOW_DISCLAIMER } from '../../src/engine/fengshui/yang/qi_flow_physics';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

vi.setConfig({ testTimeout: 30000 });

// ═══════════════════════════════════════
// 测试用 FloorPlan 构造器
// ═══════════════════════════════════════

function basePlan(overrides: Partial<FloorPlan> = {}): FloorPlan {
  return {
    id: 'test-plan',
    name: '测试户型',
    rooms: [
      { id: 'r1', name: '大厅', type: 'living', x: 0, y: 0, width: 400, height: 300 },
    ],
    doors: [
      { x: 0, y: 150, width: 20, height: 10, direction: 'west', isMain: true },
    ],
    dimensions: { width: 400, height: 300 },
    orientation: 0,
    ...overrides,
  };
}

describe('气场引擎 - 墙体/门窗/水景/子太极（Stage 3）', () => {
  // ===== 1. 含墙户型：气流不穿墙 =====
  it('真实墙体应阻挡气流：全高隔墙后方不应有气流点', () => {
    // 垂直隔墙 x=200 贯穿全高（厚12px → 光栅化后约3格=30px 墙带 190-219）
    const plan = basePlan({
      walls: [{ id: 'w1', x1: 200, y1: 0, x2: 200, y2: 300, thickness: 12 }],
      // 窗放在左半区北墙，避免反向模拟从右半区注入气流
      windows: [{ id: 'win1', x: 100, y: 0, width: 20, height: 10 }],
    });
    const result = simulateQiFlow(plan, '子', '午');

    expect(result.paths.length).toBeGreaterThan(0);
    // 每步位移 ≤1 格（10px），3 格墙带无法穿透；留反射抖动余量至 240px
    for (const path of result.paths) {
      for (const p of path.points) {
        expect(p.x).toBeLessThanOrEqual(240);
      }
    }
  });

  it('无墙数据时降级为房间边界推断，模拟仍可运行', () => {
    const plan = basePlan(); // 无 walls 字段
    const result = simulateQiFlow(plan, '子', '午');
    expect(result.paths.length).toBeGreaterThan(0);
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
  });

  // ===== 2. 窗为出口：门入窗出路径终止于窗 =====
  it('气流抵达窗户细胞后应终止（门入窗出）', () => {
    // 直廊：西门进气向东，东端窗为出口
    const plan: FloorPlan = {
      id: 'corridor',
      name: '直廊',
      rooms: [{ id: 'r1', name: '走廊', type: 'living', x: 0, y: 0, width: 200, height: 100 }],
      doors: [{ x: 0, y: 50, width: 10, height: 10, direction: 'west', isMain: true }],
      dimensions: { width: 200, height: 100 },
      orientation: 0,
      windows: [{ id: 'win1', x: 190, y: 45, width: 10, height: 10 }],
    };
    const result = simulateQiFlow(plan, '酉', '卯');

    expect(result.paths.length).toBeGreaterThan(0);
    // 至少一条路径终点落在窗户附近（窗细胞 x≥190，容差 15px）
    const reachedWindow = result.paths.some(path => {
      const last = path.points[path.points.length - 1];
      return last.x >= 175 && Math.abs(last.y - 50) <= 30;
    });
    expect(reachedWindow).toBe(true);
  });

  it('identifyOutlets 应优先使用真实窗户（反向窗入门出路径起点在窗）', () => {
    const plan = basePlan({
      windows: [{ id: 'win1', x: 380, y: 140, width: 10, height: 20 }],
    });
    const result = simulateQiFlow(plan, '子', '午');
    // 反向模拟以窗为进气口，必有路径起点位于窗附近
    const startsAtWindow = result.paths.some(path => {
      const first = path.points[0];
      return Math.abs(first.x - 385) <= 30 && Math.abs(first.y - 150) <= 30;
    });
    expect(startsAtWindow).toBe(true);
  });

  // ===== 3. 水景截止：鱼缸家具遇水则止 =====
  it('鱼缸（aquarium）家具应形成水域，气流遇水衰减截止', () => {
    // 直廊中段横置鱼缸墙（x=100-140，贯穿全高），气流从西门入
    const plan: FloorPlan = {
      id: 'aqua-corridor',
      name: '水景廊',
      rooms: [{ id: 'r1', name: '走廊', type: 'living', x: 0, y: 0, width: 300, height: 100 }],
      doors: [{ x: 0, y: 50, width: 10, height: 10, direction: 'west', isMain: true }],
      dimensions: { width: 300, height: 100 },
      orientation: 0,
      furniture: [
        { id: 'f1', kind: 'aquarium', x: 100, y: 0, width: 40, height: 100 },
      ],
    };
    const result = simulateQiFlow(plan, '酉', '卯');

    expect(result.paths.length).toBeGreaterThan(0);
    // 水中每步速度×0.3，约3格内衰减至截止：任何路径点不应深入水域之后（x>180）
    for (const path of result.paths) {
      for (const p of path.points) {
        expect(p.x).toBeLessThanOrEqual(180);
      }
    }
    // 且存在因遇水截止的 dead 路径
    const hasDead = result.paths.some(p => p.type === 'dead');
    expect(hasDead).toBe(true);
  });

  // ===== 4. 子太极生成：家具净高决定分割类型 =====
  it('净高≥180cm 家具应使房间太极场 separationType=division', () => {
    // 小房间（100x100，尺寸推断本应为 none），放 200cm 高柜 → division
    const plan: FloorPlan = {
      id: 'taiji-division',
      name: '高柜房',
      rooms: [{ id: 'r1', name: '房间', type: 'bedroom', x: 0, y: 0, width: 100, height: 100 }],
      doors: [{ x: 0, y: 50, width: 10, height: 10, direction: 'west', isMain: true }],
      dimensions: { width: 100, height: 100 },
      orientation: 0,
      furniture: [
        { id: 'f1', kind: 'wardrobe', x: 40, y: 40, width: 20, height: 20, realHeightCm: 200 },
      ],
    };
    const result = simulateQiFlow(plan, '子', '午');
    const field = result.taijiFields.find(f => f.roomId === 'r1');
    expect(field).toBeDefined();
    expect(field!.separationType).toBe('division');
    expect(field!.rings.length).toBeGreaterThan(0);
  });

  it('净高120-150cm 家具应使房间太极场 separationType=partition', () => {
    const plan: FloorPlan = {
      id: 'taiji-partition',
      name: '半隔房',
      rooms: [{ id: 'r1', name: '房间', type: 'living', x: 0, y: 0, width: 100, height: 100 }],
      doors: [{ x: 0, y: 50, width: 10, height: 10, direction: 'west', isMain: true }],
      dimensions: { width: 100, height: 100 },
      orientation: 0,
      furniture: [
        { id: 'f1', kind: 'counter', x: 40, y: 40, width: 20, height: 20, realHeightCm: 130 },
      ],
    };
    const result = simulateQiFlow(plan, '子', '午');
    const field = result.taijiFields.find(f => f.roomId === 'r1');
    expect(field).toBeDefined();
    expect(field!.separationType).toBe('partition');
  });

  it('无高家具的小房间 separationType=none（不受家具规则影响）', () => {
    const plan: FloorPlan = {
      id: 'taiji-none',
      name: '小房',
      rooms: [{ id: 'r1', name: '房间', type: 'storage', x: 0, y: 0, width: 100, height: 100 }],
      doors: [{ x: 0, y: 50, width: 10, height: 10, direction: 'west', isMain: true }],
      dimensions: { width: 100, height: 100 },
      orientation: 0,
    };
    const result = simulateQiFlow(plan, '子', '午');
    const field = result.taijiFields.find(f => f.roomId === 'r1');
    expect(field).toBeDefined();
    expect(field!.separationType).toBe('none');
  });
});

// ═════════════════════════════════════
// 逆时针偏置 ccwBias（“气逆时针行”）
// ═════════════════════════════════════

describe('气流逆时针偏置 ccwBias', () => {
  /** 路径总转角叉积和（屏幕坐标 y 向下：负叉积=视觉逆时针转向） */
  function sumTurnCross(result: ReturnType<typeof simulateQiFlow>): number {
    let sum = 0;
    for (const path of result.paths) {
      const pts = path.points;
      for (let i = 2; i < pts.length; i++) {
        const dx1 = pts[i - 1].x - pts[i - 2].x, dy1 = pts[i - 1].y - pts[i - 2].y;
        const dx2 = pts[i].x - pts[i - 1].x, dy2 = pts[i].y - pts[i - 1].y;
        sum += dx1 * dy2 - dy1 * dx2;
      }
    }
    return sum;
  }

  it('对称户型下，开启 ccwBias 的路径比 ccwBias=0 更呈逆时针倾向（叉积和更负）', () => {
    const plan = basePlan(); // 对称方厅，西门居中
    const biased = simulateQiFlow(plan, '子', '午', [], [], { ccwBias: 0.5 });
    const neutral = simulateQiFlow(plan, '子', '午', [], [], { ccwBias: 0 });
    expect(sumTurnCross(biased)).toBeLessThan(sumTurnCross(neutral));
  });

  it('默认 ccwBias=0.12 不破坏基本模拟（路径存在且评分合法）', () => {
    const result = simulateQiFlow(basePlan(), '子', '午');
    expect(result.paths.length).toBeGreaterThan(0);
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
  });
});

// ═════════════════════════════════
// 走廊 BFS 引导 + 衰减修复（风场不再只在门口）
// ═════════════════════════════════

describe('风场传播修复：多房间可达 + 末端衰减', () => {
  /** 三室户型：客厅（西）+ 卧室（东北）+ 厨房（东南），内门打通房间边界墙 */
  function threeRoomPlan(): FloorPlan {
    return {
      id: 'three-room',
      name: '三室户型',
      rooms: [
        { id: 'living', name: '客厅', type: 'living', x: 0, y: 0, width: 200, height: 300 },
        { id: 'bedroom', name: '卧室', type: 'bedroom', x: 200, y: 0, width: 200, height: 150 },
        { id: 'kitchen', name: '厨房', type: 'kitchen', x: 200, y: 150, width: 200, height: 150 },
      ],
      doors: [
        { x: 0, y: 150, width: 20, height: 10, direction: 'west', isMain: true },
        // 内门：打通 x=200 边界墙（门格覆盖墙细胞）
        { x: 190, y: 70, width: 20, height: 10, direction: 'west', isMain: false },
        { x: 190, y: 220, width: 20, height: 10, direction: 'west', isMain: false },
      ],
      dimensions: { width: 400, height: 300 },
      orientation: 0,
    };
  }

  it('每个连通房间都应有流线到达（可达房间数 ≥ 连通房间数）', () => {
    const plan = threeRoomPlan();
    const result = simulateQiFlow(plan, '子', '午');
    expect(result.paths.length).toBeGreaterThan(0);

    // 逐房间检查：存在流线点落在房间内部（避开边界墙 20px 缓冲）
    for (const room of plan.rooms) {
      const covered = result.paths.some(path =>
        path.points.some(p =>
          p.x > room.x + 20 && p.x < room.x + room.width - 20 &&
          p.y > room.y + 20 && p.y < room.y + room.height - 20
        )
      );
      expect(covered, `房间 ${room.name} 应有流线覆盖`).toBe(true);
    }
  });

  it('流线末端 intensity 应低于起点（沿途衰减）', () => {
    const result = simulateQiFlow(threeRoomPlan(), '子', '午');
    const longPaths = result.paths.filter(p => p.points.length > 5);
    expect(longPaths.length).toBeGreaterThan(0);
    for (const path of longPaths) {
      const first = path.intensities[0];
      const last = path.intensities[path.intensities.length - 1];
      expect(last).toBeLessThanOrEqual(first);
    }
    // 至少一条长路径严格衰减
    expect(longPaths.some(p => p.intensities[p.intensities.length - 1] < p.intensities[0])).toBe(true);
  });

  it('走廊引导路径存在：branch 型流线覆盖至深处房间中心附近', () => {
    const plan = threeRoomPlan();
    const result = simulateQiFlow(plan, '子', '午');
    // 卧室中心 (300,75)：应有 branch 流线终点落在其 40px 邻域
    const deepReached = result.paths.some(p => {
      if (p.type !== 'branch') return false;
      const last = p.points[p.points.length - 1];
      return Math.abs(last.x - 300) <= 40 && Math.abs(last.y - 75) <= 40;
    });
    expect(deepReached).toBe(true);
  });
});

// ═════════════════════════════════════
// 发布前体检：模拟数据明示（B1.5）
// ═════════════════════════════════════

describe('发布前体检：气流模拟性质明示', () => {
  it('simulateQiFlow 结果应标注 simulated=true 且 disclaimer 非空', () => {
    const result = simulateQiFlow(basePlan(), '子', '午');
    expect(result.simulated).toBe(true);
    expect(result.disclaimer.length).toBeGreaterThan(0);
    expect(result.disclaimer).toContain('示意性模拟');
  });

  it('QI_FLOW_DISCLAIMER 常量与结果字段一致（UI 复用单源文案）', () => {
    const result = simulateQiFlow(basePlan(), '子', '午');
    expect(result.disclaimer).toBe(QI_FLOW_DISCLAIMER);
    expect(QI_FLOW_DISCLAIMER).toContain('非实测数据');
  });
});
