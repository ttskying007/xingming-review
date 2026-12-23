/**
 * B1382 灶位配命 token 接通锁
 * - genStove stove_{命卦索引}_{方位索引}（GEN_STOVE_001-064 64 条八宅明镜灶位论）此前幽灵死规则零产出
 * - residential_layout_engine 接通：宅主命卦（同 B1381 床位口径）+ 厨房房间八方位
 * - 诚实边界：多厨房取首间；无厨房/方位未定/ownerBirthYear 缺省不产
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';

type RoomSpec = { type: string; x: number; y: number; width: number; height: number; direction?: string };

function makeInput(rooms: RoomSpec[], owner?: { birthYear: number; gender: 'male' | 'female' }): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: [
        ...rooms.map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
        // B1400 背景补盖：消除 sha_missing_* 缺角条挤 cap（storage 无 token、总面积<0.9 不触发 house_square）
        { id: 'bg_n', name: 'storage', type: 'storage', x: 0, y: 0, width: 12, height: 4 },
        { id: 'bg_s', name: 'storage', type: 'storage', x: 0, y: 8, width: 12, height: 4 },
        { id: 'bg_e', name: 'storage', type: 'storage', x: 10.5, y: 4, width: 1.5, height: 4 },
      ],
      doors: [],
    },
    sitting: '子山午向',
    facing: '午',
    favorableElements: ['木'],
    ...(owner ? { ownerBirthYear: owner.birthYear, ownerGender: owner.gender } : {}),
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

function evidenceFor(input: ResidentialLayoutInput): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, mockReport) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

describe('B1382 灶位配命 token 接通', () => {
  it('1972 男（坎命）厨房正北 → GEN_STOVE_001 命灶相合（+5）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'kitchen', x: 1, y: 1, width: 3, height: 3, direction: '正北' },
    ], { birthYear: 1972, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_STOVE_001');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeGreaterThan(0);
  });

  it('1985 男（乾命）厨房正北 → GEN_STOVE_005 相克（负 delta）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'kitchen', x: 1, y: 1, width: 3, height: 3, direction: '正北' },
    ], { birthYear: 1985, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_STOVE_005');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeLessThan(0);
  });

  it('多厨房取首间（负对照：第二间不产第二 token）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'kitchen', x: 1, y: 1, width: 3, height: 3, direction: '正北' },
      { type: 'kitchen', x: 8, y: 8, width: 3, height: 3, direction: '正南' },
    ], { birthYear: 1972, gender: 'male' }));
    // 1972 男坎命：首间正北 → GEN_STOVE_001；第二间正南不产（每宅一主灶）
    expect(evs.find(e => e.passageId === 'GEN_STOVE_001')).toBeDefined();
    expect(evs.find(e => e.passageId === 'GEN_STOVE_033')).toBeUndefined();
  });

  it('无厨房不产 stove token（负对照）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 1, y: 1, width: 4, height: 3, direction: '正北' },
    ], { birthYear: 1972, gender: 'male' }));
    expect(evs.find(e => e.passageId.startsWith('GEN_STOVE_'))).toBeUndefined();
  });

  it('ownerBirthYear 缺省不产 stove token（诚实缺省，负对照）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'kitchen', x: 1, y: 1, width: 3, height: 3, direction: '正北' },
    ]));
    expect(evs.find(e => e.passageId.startsWith('GEN_STOVE_'))).toBeUndefined();
  });
});
