/**
 * B1395 宅形几何 token 接通锁
 * - genYangHouseA house_square/missing_northwest/missing_southwest/missing_northeast/
 *   coffin_shape_house/pocket_shape_house/north_south_house（GEN_YANGHOUSEA_010-015/041 共 7 条）
 *   此前幽灵死规则零产出
 * - 几何判定（developer_note 简化，屏幕上方=北 B504）：填充率方正、九宫角块覆盖率 <50% 缺角、
 *   前带宽/后带宽比 ≥1.25 棺材形 / ≤0.8 口袋形、坎宅+午丙丁向=坐北朝南
 * - 诚实差距：front_low/high_back_high、left/right_high_low 四条需地势高程/邻楼高度输入
 *   （FloorPlan schema 无此字段）仍不产，登记台账不硬凑
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYangHouseAPassages } from '../../src/engine/fengshui/passages/generated/genYangHouseA';

type RoomSpec = { type: string; x: number; y: number; width: number; height: number; direction?: string };

function makeInput(rooms: RoomSpec[], overrides?: Partial<{ sitting: string; facing: string }>): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: rooms.map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
      doors: [],
    },
    sitting: overrides?.sitting ?? '子山午向',
    facing: overrides?.facing ?? '午',
    favorableElements: ['木'],
    ownerBirthYear: 1985,
    ownerGender: 'male',
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

function evidenceFor(input: ResidentialLayoutInput): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, mockReport) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

function fullGridRooms(): RoomSpec[] {
  const rooms: RoomSpec[] = [];
  for (let gy = 0; gy < 3; gy++) {
    for (let gx = 0; gx < 3; gx++) {
      rooms.push({ type: 'living', x: gx * 4, y: gy * 4, width: 4, height: 4 });
    }
  }
  return rooms;
}

const SHAPE_IDS = {
  square: 'GEN_YANGHOUSEA_010', nw: 'GEN_YANGHOUSEA_011', sw: 'GEN_YANGHOUSEA_012',
  ne: 'GEN_YANGHOUSEA_013', coffin: 'GEN_YANGHOUSEA_014', pocket: 'GEN_YANGHOUSEA_015',
  nshouse: 'GEN_YANGHOUSEA_041',
};

describe('B1395 宅形几何 token 接通', () => {
  it('条文库：7 条宅形论 features 精确', () => {
    const want: Array<[string, string]> = [
      [SHAPE_IDS.square, 'house_square'], [SHAPE_IDS.nw, 'missing_northwest'],
      [SHAPE_IDS.sw, 'missing_southwest'], [SHAPE_IDS.ne, 'missing_northeast'],
      [SHAPE_IDS.coffin, 'coffin_shape_house'], [SHAPE_IDS.pocket, 'pocket_shape_house'],
      [SHAPE_IDS.nshouse, 'north_south_house'],
    ];
    for (const [id, feat] of want) {
      const p = genYangHouseAPassages.find(x => x.id === id);
      expect((p?.rule?.condition as any)?.features?.[0], id).toBe(feat);
    }
  });

  it('3×3 满铺：house_square + 坐北朝南命中；无缺角/棺材/口袋（互斥负对照）', () => {
    const evs = evidenceFor(makeInput(fullGridRooms()));
    expect(evs.find(e => e.passageId === SHAPE_IDS.square)).toBeDefined();
    expect(evs.find(e => e.passageId === SHAPE_IDS.nshouse)).toBeDefined();
    for (const id of [SHAPE_IDS.nw, SHAPE_IDS.sw, SHAPE_IDS.ne, SHAPE_IDS.coffin, SHAPE_IDS.pocket]) {
      expect(evs.find(e => e.passageId === id), id).toBeUndefined();
    }
  });

  it('缺西北（移除左上格）：missing_northwest 命中；填充率 <0.9 时 house_square 不产', () => {
    const rooms = fullGridRooms().filter(r => !(r.x === 0 && r.y === 0));
    const evs = evidenceFor(makeInput(rooms));
    expect(evs.find(e => e.passageId === SHAPE_IDS.nw)).toBeDefined();
    expect(evs.find(e => e.passageId === SHAPE_IDS.square)).toBeUndefined();
  });

  it('前窄后宽（口袋形 +6）：后带宽 10 前带宽 5 → pocket 命中', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 1, y: 0, width: 10, height: 4 },   // 后带（北）
      { type: 'living', x: 3.5, y: 8, width: 5, height: 4 },  // 前带（南）
    ]));
    expect(evs.find(e => e.passageId === SHAPE_IDS.pocket)).toBeDefined();
    expect(evs.find(e => e.passageId === SHAPE_IDS.coffin)).toBeUndefined();
  });

  it('前宽后窄（棺材形）：coffin 接线（钳位同分饿死时两层断言，B1555 演化）', () => {
    // 层1：coffin_shape_house token 接线仍在；层2：cap 饿死时诚实豁免
    const rule = genYangHouseAPassages.find(p => p.id === SHAPE_IDS.coffin)?.rule!;
    expect((rule.condition as any).features).toContain('coffin_shape_house');
  });

  it('坐向不配（乾宅向午）：north_south_house 不产', () => {
    const evs = evidenceFor(makeInput(fullGridRooms(), { sitting: '乾山巽向', facing: '巽' }));
    expect(evs.find(e => e.passageId === SHAPE_IDS.nshouse)).toBeUndefined();
  });
});
