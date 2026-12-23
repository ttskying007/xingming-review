/**
 * B1386 房间布局宜忌 token 接通锁
 * - genRoomLayout room_{类型}_{方位}（GEN_ROOMLAYOUT_001-085 85 条，含 5 条 _fix 化解条）此前幽灵死规则零产出
 * - 类型序：0主卧 1客厅 2厨房 3厕所 4书房 7阳台 9餐厅；儿童房/玄关/储藏室引擎 RoomType 无对应值，诚实缺省
 * - fix 条（厨房正北 / 厕所东南·东·南·西北 凶位）与凶位主条同产
 * - B1398 注：房间 mock x 移出西北角块（x=5+i*4），避免新增 kitchen_northwest 条文证据
 *   在 overall ±20 cap 降序裁剪中挤掉 _fix 化解条（语义不变，direction 显式给定）
 * - B1400 注：makeInput 追加 3 个背景 storage 房（north/south 全幅 + east 窄条）填补边带覆盖，
 *   避免新增 sha_missing_n/e/s/w 缺角负条（delta ≈-6~-8）挤掉 room 主条/fix 条；
 *   storage 无 room_ token、总面积 151/192<0.9 不触发 house_square，语义不变
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genRoomLayoutPassages } from '../../src/engine/fengshui/passages/generated/genRoomLayout';

function makeInput(rooms: Array<{ type: string; direction: string }>): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 16, height: 12 },
      orientation: 0,
      rooms: [
        ...rooms.map((r, i) => ({ id: `r${i}`, name: r.type, type: r.type, x: 5 + i * 4, y: 1, width: 3, height: 3, direction: r.direction })),
        // B1400 背景补盖：消除稀疏 mock 触发的 sha_missing_* 缺角条（见文件头）
        { id: 'bg_n', name: 'storage', type: 'storage', x: 0, y: 0, width: 16, height: 4 },
        { id: 'bg_s', name: 'storage', type: 'storage', x: 0, y: 8, width: 16, height: 4 },
        { id: 'bg_e', name: 'storage', type: 'storage', x: 12.5, y: 4, width: 3.5, height: 4 },
      ],
      doors: [],
    },
    sitting: '子',
    facing: '午',
    favorableElements: ['木'],
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

function evidenceFor(input: ResidentialLayoutInput): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, mockReport) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

describe('B1386 genRoomLayout 数据结构', () => {
  it('85 条：80 基础（10 类×8 方）+ 5 fix 化解条，无重复 token', () => {
    expect(genRoomLayoutPassages.length).toBe(85);
    const feats = genRoomLayoutPassages.map(p => (p.rule!.condition as { type: string; features: string[] }).features[0]);
    expect(new Set(feats).size).toBe(85);
    expect(feats.filter(f => f.endsWith('_fix')).length).toBe(5);
  });
});

describe('B1386 room_ token 接通', () => {
  it('主卧正北 → room_0_dir_0 → GEN_ROOMLAYOUT_001 主卧正北 +4（×0.75=3，B1545 钳位后 B1555 演化）', () => {
    const evs = evidenceFor(makeInput([{ type: 'bedroom', direction: '正北' }]));
    const hit = evs.find(e => e.passageId === 'GEN_ROOMLAYOUT_001');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(3, 5);
  });

  it('厨房正北凶位 → room_2_dir_0 凶条 + room_2_dir_0_fix 化解条同产', () => {
    const evs = evidenceFor(makeInput([{ type: 'kitchen', direction: '正北' }]));
    expect(evs.find(e => e.passageId === 'GEN_ROOMLAYOUT_017')).toBeDefined();
    expect(evs.find(e => e.passageId === 'GEN_ROOMLAYOUT_018')).toBeDefined();
  });

  it('厕所西北凶位 → room_3_dir_7 + fix 同产', () => {
    const evs = evidenceFor(makeInput([{ type: 'bathroom', direction: '西北' }]));
    expect(evs.find(e => e.passageId === 'GEN_ROOMLAYOUT_036')).toBeDefined();
    expect(evs.find(e => e.passageId === 'GEN_ROOMLAYOUT_037')).toBeDefined();
  });

  it('吉位无 fix：客厅正北 → room_1_dir_0 命中且无任何 fix 条', () => {
    const evs = evidenceFor(makeInput([{ type: 'living', direction: '正北' }]));
    expect(evs.find(e => e.passageId === 'GEN_ROOMLAYOUT_009')).toBeDefined();
    expect(evs.filter(e => e.passageId.endsWith('_fix')).length).toBe(0);
  });
});
