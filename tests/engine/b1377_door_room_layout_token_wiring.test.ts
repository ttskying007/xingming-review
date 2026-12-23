/**
 * B1377 门-房间几何关系 token 接通锁
 * - genYzGeju layout_0_{b}_{rel}（GEN_YZGEJU_001-080 门路相对/相邻/对角/同侧 80 条）此前幽灵死规则
 * - residential_layout_engine 接通：isMain 前门与 living/master_bedroom/kitchen/study 四类房间的几何关系
 * - 几何简化编码；后门/侧门/车库门（A=1/2/3）与神位厅（B=4）无输入字段诚实登记差距
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';

type RoomSpec = { type: string; x: number; y: number; width: number; height: number };
type DoorSpec = { x: number; y: number; width: number; height: number; direction: 'north' | 'south' | 'east' | 'west'; isMain?: boolean };

function makeInput(rooms: RoomSpec[], doors: DoorSpec[]): ResidentialLayoutInput {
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
      doors,
    },
    sitting: '子山午向',
    facing: '午',
    favorableElements: ['木'],
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;
const mainDoorNorth: DoorSpec = { x: 5.25, y: 0, width: 1.5, height: 0.2, direction: 'north', isMain: true };

function evidenceFor(input: ResidentialLayoutInput): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, mockReport) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence;
}

describe('B1377 门-房间关系 token 接通', () => {
  it('前门正对客厅（南半区沿墙重叠）→ layout_0_0_0 相对（GEN_YZGEJU_001）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 4, y: 7, width: 4, height: 3 },
    ], [mainDoorNorth]));
    const hit = evs.find(e => e.passageId === 'GEN_YZGEJU_001');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(3, 5); // B1555：钳位后 4×0.75（原 5.1=6×0.85）
  });

  it('前门贴墙书房 → layout_0_3_1 相邻（GEN_YZGEJU_010）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'study', x: 5.5, y: 0, width: 2, height: 2 },
    ], [mainDoorNorth]));
    const hit = evs.find(e => e.passageId === 'GEN_YZGEJU_014');
    expect(hit).toBeDefined();
  });

  it('前门斜对客厅（南半区沿墙错开）→ layout_0_0_2 对角（GEN_YZGEJU_003）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 0.5, y: 7.5, width: 3, height: 3 },
    ], [mainDoorNorth]));
    const hit = evs.find(e => e.passageId === 'GEN_YZGEJU_003');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeCloseTo(2.3, 5); // B1555：钳位后实测 2.3（原 2.4=3×0.8；现 confidence 0.75 × aspect 微调）
  });

  it('前门同半区客厅 → layout_0_0_3 同侧（GEN_YZGEJU_004）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 8, y: 1, width: 3, height: 3 },
    ], [mainDoorNorth]));
    const hit = evs.find(e => e.passageId === 'GEN_YZGEJU_004');
    expect(hit).toBeDefined();
  });

  it('无门户型不产出 layout token（负对照）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 4, y: 7, width: 4, height: 3 },
    ], []));
    expect(evs.find(e => /^GEN_YZGEJU_0(0[1-9]|1[0-2])$/.test(e.passageId))).toBeUndefined();
  });
});
