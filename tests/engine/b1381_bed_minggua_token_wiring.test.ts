/**
 * B1381 床位配命 token 接通锁
 * - genBed bed_{命卦索引}_{方位索引}（GEN_BED_001-064 64 条）此前幽灵死规则零产出
 * - residential_layout_engine 接通：宅主出生年+性别 → calculateMingGua 洛书数 → [坎坤震巽乾兑艮离] 索引；
 *   主卧房间八方位（0正北/1东北/2正东/3东南/4正南/5西南/6正西/7西北）
 * - 诚实边界：非主卧不产（每宅一命主一主床）；方位未定不产；ownerBirthYear 缺省不产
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
      rooms: rooms.map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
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

describe('B1381 床位配命 token 接通', () => {
  it('1972 男（坎命）主卧正北 → GEN_BED_001 命床相配（+5）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'bedroom', x: 1, y: 1, width: 4, height: 3, direction: '正北' },
    ], { birthYear: 1972, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_BED_001');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeGreaterThan(0);
  });

  it('1985 男（乾命）主卧正北 → GEN_BED_005 命床不配（负 delta）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'bedroom', x: 1, y: 1, width: 4, height: 3, direction: '正北' },
    ], { birthYear: 1985, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_BED_005');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeLessThan(0);
  });

  it('1972 男（坎命）主卧正南 → GEN_BED_033 不配（负 delta）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'bedroom', x: 1, y: 1, width: 4, height: 3, direction: '正南' },
    ], { birthYear: 1972, gender: 'male' }));
    const hit = evs.find(e => e.passageId === 'GEN_BED_033');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeLessThan(0);
  });

  it('无主卧不产 bed token（负对照）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 1, y: 1, width: 4, height: 3, direction: '正北' },
    ], { birthYear: 1972, gender: 'male' }));
    expect(evs.find(e => e.passageId.startsWith('GEN_BED_'))).toBeUndefined();
  });

  it('ownerBirthYear 缺省不产 bed token（诚实缺省，负对照）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'bedroom', x: 1, y: 1, width: 4, height: 3, direction: '正北' },
    ]));
    expect(evs.find(e => e.passageId.startsWith('GEN_BED_'))).toBeUndefined();
  });
});
