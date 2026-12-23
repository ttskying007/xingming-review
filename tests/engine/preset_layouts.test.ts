import { describe, it, expect } from 'vitest';
import { PRESET_FLOORPLANS } from '../../src/data/preset_floorplans';
import { PRESET_STORE_LAYOUTS } from '../../src/data/preset_store_layouts';
import type { DoorPosition, FloorPlan, FloorPlanRoom } from '../../src/engine/fengshui/yang/floorplan_models';

// ═══════════════════════════════════════════
// W2: 预设户型/门店数据结构校验（房间不重叠、必填字段、边界合法）
// ═══════════════════════════════════════════

/** 两个矩形是否有面积重叠（共边不算） */
function roomsOverlap(a: FloorPlanRoom, b: FloorPlanRoom): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x
    && a.y < b.y + b.height && a.y + a.height > b.y;
}

function validatePlans(plans: FloorPlan[]) {
  it('id/name 唯一且非空', () => {
    const ids = plans.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of plans) {
      expect(p.id.length).toBeGreaterThan(0);
      expect(p.name.length).toBeGreaterThan(0);
    }
  });

  it('每个预设至少一个房间且必有主门', () => {
    for (const p of plans) {
      expect(p.rooms.length, p.name).toBeGreaterThan(0);
      expect(p.doors.some(d => d.isMain), `${p.name} 缺主门`).toBe(true);
    }
  });

  it('房间互不重叠且在户型边界内', () => {
    for (const p of plans) {
      for (let i = 0; i < p.rooms.length; i++) {
        const r = p.rooms[i];
        expect(r.width, `${p.name}/${r.name} 宽度`).toBeGreaterThan(0);
        expect(r.height, `${p.name}/${r.name} 高度`).toBeGreaterThan(0);
        expect(r.x, `${p.name}/${r.name} x`).toBeGreaterThanOrEqual(0);
        expect(r.y, `${p.name}/${r.name} y`).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width, `${p.name}/${r.name} 越右界`).toBeLessThanOrEqual(p.dimensions.width);
        expect(r.y + r.height, `${p.name}/${r.name} 越下界`).toBeLessThanOrEqual(p.dimensions.height);
        for (let j = i + 1; j < p.rooms.length; j++) {
          expect(
            roomsOverlap(r, p.rooms[j]),
            `${p.name}: ${r.name} 与 ${p.rooms[j].name} 重叠`,
          ).toBe(false);
        }
      }
    }
  });

  it('楼层字段合法（floorLevel ≤ totalFloors）', () => {
    for (const p of plans) {
      if (p.floorLevel != null && p.totalFloors != null) {
        expect(p.floorLevel, p.name).toBeGreaterThanOrEqual(1);
        expect(p.floorLevel, p.name).toBeLessThanOrEqual(p.totalFloors);
      }
    }
  });

  it('外六事条目字段完整（id/kind/尺寸）', () => {
    for (const p of plans) {
      for (const ef of p.externalFeatures ?? []) {
        expect(ef.id.length, p.name).toBeGreaterThan(0);
        expect(ef.kind.length, p.name).toBeGreaterThan(0);
        expect(ef.width, `${p.name}/${ef.id}`).toBeGreaterThan(0);
        expect(ef.height, `${p.name}/${ef.id}`).toBeGreaterThan(0);
      }
    }
  });
}

describe('预设住宅/农村院落户型（PRESET_FLOORPLANS）', () => {
  validatePlans(PRESET_FLOORPLANS);

  it('包含 4 类农村院落预设（四合院/三合院/带厢房/两层农宅）', () => {
    const ids = PRESET_FLOORPLANS.map(p => p.id);
    expect(ids).toContain('siheyuan');
    expect(ids).toContain('sanheyuan');
    expect(ids).toContain('rural_wing');
    expect(ids).toContain('rural_2f_l1');
    expect(ids).toContain('rural_2f_l2');
  });

  it('农村院落预设带院落标记与外六事示例', () => {
    const siheyuan = PRESET_FLOORPLANS.find(p => p.id === 'siheyuan')!;
    expect(siheyuan.courtyard).toBe(true);
    expect(siheyuan.externalFeatures!.length).toBeGreaterThanOrEqual(4);
    expect(siheyuan.rooms.some(r => r.type === 'main_hall')).toBe(true);
    expect(siheyuan.rooms.some(r => r.type === 'wing')).toBe(true);
    expect(siheyuan.rooms.some(r => r.type === 'courtyard_space')).toBe(true);
  });

  it('两层农宅以 floorLevel 区分层', () => {
    const l1 = PRESET_FLOORPLANS.find(p => p.id === 'rural_2f_l1')!;
    const l2 = PRESET_FLOORPLANS.find(p => p.id === 'rural_2f_l2')!;
    expect(l1.floorLevel).toBe(1);
    expect(l2.floorLevel).toBe(2);
    expect(l1.totalFloors).toBe(2);
  });
});

describe('预设门店/办公布局（PRESET_STORE_LAYOUTS）', () => {
  validatePlans(PRESET_STORE_LAYOUTS);

  it('包含 3 项办公预设且使用办公房型', () => {
    const ids = PRESET_STORE_LAYOUTS.map(p => p.id);
    expect(ids).toContain('office_small');
    expect(ids).toContain('office_mid');
    expect(ids).toContain('office_coworking');

    const mid = PRESET_STORE_LAYOUTS.find(p => p.id === 'office_mid')!;
    expect(mid.rooms.some(r => r.type === 'office')).toBe(true);
    expect(mid.rooms.some(r => r.type === 'meeting')).toBe(true);
    expect(mid.rooms.some(r => r.type === 'corridor')).toBe(true);
    expect(mid.rooms.some(r => r.type === 'reception')).toBe(true);
    expect(mid.buildingEntryDirection).toBeDefined();
    expect(mid.floorLevel).toBeGreaterThanOrEqual(1);
  });
});

// ═══════════════════════════════════════════
// 问题3a：预设布局共边贴边 + 门窗上墙规则
// （房间两两共边无微隙；院落非庭院房间贴画布；
//   门落共享墙线/画布外框；窗仅落画布外框不跨内墙）
// ═══════════════════════════════════════════

const WALL_EPS = 1; // 墙线容差（px）

interface WallLine { x1: number; y1: number; x2: number; y2: number }

/** 收集户型墙线：画布四边 + 显式 walls + 房间两两共享边 */
function collectWallLines(p: FloorPlan): WallLine[] {
  const lines: WallLine[] = [];
  const { width: W, height: H } = p.dimensions;
  lines.push(
    { x1: 0, y1: 0, x2: W, y2: 0 },
    { x1: 0, y1: H, x2: W, y2: H },
    { x1: 0, y1: 0, x2: 0, y2: H },
    { x1: W, y1: 0, x2: W, y2: H },
  );
  for (const w of p.walls ?? []) {
    lines.push({ x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2 });
  }
  const rs = p.rooms;
  for (let i = 0; i < rs.length; i++) {
    for (let j = i + 1; j < rs.length; j++) {
      const a = rs[i], b = rs[j];
      const axOv = a.x < b.x + b.width && a.x + a.width > b.x;
      const ayOv = a.y < b.y + b.height && a.y + a.height > b.y;
      if (axOv && a.y + a.height === b.y) {
        lines.push({ x1: Math.max(a.x, b.x), y1: a.y + a.height, x2: Math.min(a.x + a.width, b.x + b.width), y2: a.y + a.height });
      }
      if (axOv && b.y + b.height === a.y) {
        lines.push({ x1: Math.max(a.x, b.x), y1: b.y + b.height, x2: Math.min(a.x + a.width, b.x + b.width), y2: b.y + b.height });
      }
      if (ayOv && a.x + a.width === b.x) {
        lines.push({ x1: a.x + a.width, y1: Math.max(a.y, b.y), x2: a.x + a.width, y2: Math.min(a.y + a.height, b.y + b.height) });
      }
      if (ayOv && b.x + b.width === a.x) {
        lines.push({ x1: b.x + b.width, y1: Math.max(a.y, b.y), x2: b.x + b.width, y2: Math.min(a.y + a.height, b.y + b.height) });
      }
    }
  }
  return lines;
}

/** 门是否至少一条平行边落在某墙线段上（容差 WALL_EPS）且范围重叠 */
function doorOnWall(d: DoorPosition, lines: WallLine[]): boolean {
  for (const l of lines) {
    if (Math.abs(l.y1 - l.y2) <= WALL_EPS) {
      // 水平墙线：门的上/下边对齐且沿墙范围重叠
      const wLo = Math.min(l.x1, l.x2), wHi = Math.max(l.x1, l.x2);
      const overlap = Math.min(d.x + d.width, wHi) - Math.max(d.x, wLo) > 0;
      if (overlap && (Math.abs(d.y - l.y1) <= WALL_EPS || Math.abs(d.y + d.height - l.y1) <= WALL_EPS)) return true;
    } else if (Math.abs(l.x1 - l.x2) <= WALL_EPS) {
      // 垂直墙线：门的左/右边对齐且沿墙范围重叠
      const wLo = Math.min(l.y1, l.y2), wHi = Math.max(l.y1, l.y2);
      const overlap = Math.min(d.y + d.height, wHi) - Math.max(d.y, wLo) > 0;
      if (overlap && (Math.abs(d.x - l.x1) <= WALL_EPS || Math.abs(d.x + d.width - l.x1) <= WALL_EPS)) return true;
    }
  }
  return false;
}

/** 窗是否至少一条边落在画布外框（外墙）；窗可骑框向外延伸，故起点落在右/底框也算贴框 */
function windowOnFrame(w: { x: number; y: number; width: number; height: number }, W: number, H: number): boolean {
  return w.x === 0 || w.x === W || w.x + w.width === W
    || w.y === 0 || w.y === H || w.y + w.height === H;
}

describe('问题3a：预设布局共边贴边与门窗上墙规则', () => {
  const allPlans = [...PRESET_FLOORPLANS, ...PRESET_STORE_LAYOUTS];

  it('相邻房间共边无微隙（0 < 间隙 < 20px 判失败）', () => {
    for (const p of allPlans) {
      const rs = p.rooms;
      for (let i = 0; i < rs.length; i++) {
        for (let j = i + 1; j < rs.length; j++) {
          const a = rs[i], b = rs[j];
          const axOv = a.x < b.x + b.width && a.x + a.width > b.x;
          const ayOv = a.y < b.y + b.height && a.y + a.height > b.y;
          if (axOv) {
            const gapDown = b.y - (a.y + a.height);
            const gapUp = a.y - (b.y + b.height);
            expect(gapDown > 0 && gapDown < 20, `${p.name}: ${a.name} 与 ${b.name} 纵向微隙 ${gapDown}px`).toBe(false);
            expect(gapUp > 0 && gapUp < 20, `${p.name}: ${a.name} 与 ${b.name} 纵向微隙 ${gapUp}px`).toBe(false);
          }
          if (ayOv) {
            const gapRight = b.x - (a.x + a.width);
            const gapLeft = a.x - (b.x + b.width);
            expect(gapRight > 0 && gapRight < 20, `${p.name}: ${a.name} 与 ${b.name} 横向微隙 ${gapRight}px`).toBe(false);
            expect(gapLeft > 0 && gapLeft < 20, `${p.name}: ${a.name} 与 ${b.name} 横向微隙 ${gapLeft}px`).toBe(false);
          }
        }
      }
    }
  });

  it('院落预设：非庭院房间至少一边贴画布边缘', () => {
    // 规则只适用于农村院落（绕院一圈布局）；城市公寓天然含内部房间（如餐厅）
    const courtyardPlans = PRESET_FLOORPLANS.filter(p => p.courtyard === true);
    expect(courtyardPlans.length).toBeGreaterThan(0);
    for (const p of courtyardPlans) {
      for (const r of p.rooms) {
        if (r.type === 'courtyard_space') continue;
        const touches = r.x === 0 || r.x + r.width === p.dimensions.width
          || r.y === 0 || r.y + r.height === p.dimensions.height;
        expect(touches, `${p.name}/${r.name} 未贴画布边缘`).toBe(true);
      }
    }
  });

  it('院落预设：户型外框贴合画布四边', () => {
    for (const p of PRESET_FLOORPLANS) {
      const { width: W, height: H } = p.dimensions;
      expect(p.rooms.some(r => r.x === 0), `${p.name} 缺左侧贴边`).toBe(true);
      expect(p.rooms.some(r => r.x + r.width === W), `${p.name} 缺右侧贴边`).toBe(true);
      expect(p.rooms.some(r => r.y === 0), `${p.name} 缺顶部贴边`).toBe(true);
      expect(p.rooms.some(r => r.y + r.height === H), `${p.name} 缺底部贴边`).toBe(true);
    }
  });

  it('所有预设：门落墙线（共享墙线或画布外框，容差 1px）', () => {
    for (const p of allPlans) {
      const lines = collectWallLines(p);
      for (const d of p.doors) {
        expect(doorOnWall(d, lines), `${p.name} 门(${d.x},${d.y}) 未落墙线`).toBe(true);
      }
    }
  });

  it('所有预设：窗仅落画布外框，不跨内墙', () => {
    for (const p of allPlans) {
      const { width: W, height: H } = p.dimensions;
      for (const w of p.windows ?? []) {
        expect(windowOnFrame(w, W, H), `${p.name} 窗 ${w.id} 未落画布外框`).toBe(true);
      }
    }
  });
});
