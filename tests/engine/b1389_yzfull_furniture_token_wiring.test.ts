/**
 * B1389 家具布置 token 接通锁
 * - genYzFull {kt|ws|cf}_{item}_{方位}（GEN_YZFULL_001-144 144 条阳宅家具布位）此前幽灵死规则零产出
 * - 接通：遍历 furnitureItems，按家具相对所属房间中心的八方位产 token
 * - 诚实缺省：多义 type 结合 roomType 消歧（cabinet：客厅=电视柜 kt_1 / 厨房=灶台 cf_0）；
 *   条文未收录对应物的家具（餐桌/书柜/床头柜/鱼缸/挂画/时钟/窗户/镜子/排烟口等）不产
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYzFullPassages } from '../../src/engine/fengshui/passages/generated/genYzFull';

function makeInput(rooms: Array<Record<string, unknown>>): ResidentialLayoutInput {
  return {
    floorPlan: { dimensions: { width: 16, height: 12 }, orientation: 0, rooms: rooms as any, doors: [] },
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

describe('B1389 genYzFull 数据结构', () => {
  it('144 条：kt 64 + ws 48 + cf 32', () => {
    expect(genYzFullPassages.length).toBe(144);
    const feats = genYzFullPassages.map(p => (p.rule!.condition as { type: string; features: string[] }).features[0]);
    expect(feats.filter(f => f.startsWith('kt_')).length).toBe(64);
    expect(feats.filter(f => f.startsWith('ws_')).length).toBe(48);
    expect(feats.filter(f => f.startsWith('cf_')).length).toBe(32);
  });
});

describe('B1389 家具 token 接通', () => {
  const LIVING_BED_KITCHEN = [
    { id: 'r0', name: 'living', type: 'living', x: 6, y: 6, width: 10, height: 6, direction: '正南' },
    { id: 'r1', name: 'bedroom', type: 'bedroom', x: 1, y: 1, width: 4, height: 4, direction: '正北' },
    { id: 'r2', name: 'kitchen', type: 'kitchen', x: 12, y: 1, width: 3, height: 4, direction: '东北' },
  ];

  it('客厅+卧室+厨房场景：多条 kt_/ws_/cf_ 条文命中（e2e 探针锚点）', () => {
    const evs = evidenceFor(makeInput(LIVING_BED_KITCHEN));
    const ids = evs.map(e => e.passageId);
    expect(ids).toContain('GEN_YZFULL_008'); // kt_0_7 沙发西北 +5×0.8=4
    expect(ids).toContain('GEN_YZFULL_116'); // cf_0_3 灶台东南 +5×0.8=4
    expect(ids).toContain('GEN_YZFULL_017'); // kt_2_0 茶几正北 -4×0.8=-3.2
    expect(ids).toContain('GEN_YZFULL_071'); // ws_1_? 梳妆台 -3.2
  });

  it('多义消歧：客厅 cabinet → kt_1（电视）而非 cf_0（灶台）', () => {
    const evs = evidenceFor(makeInput([{ id: 'r0', name: 'living', type: 'living', x: 6, y: 6, width: 10, height: 6, direction: '正南' }]));
    const ids = evs.map(e => e.passageId);
    const kt1 = ids.filter(id => Number(id.replace('GEN_YZFULL_', '')) >= 9 && Number(id.replace('GEN_YZFULL_', '')) <= 16);
    expect(kt1.length).toBeGreaterThan(0); // kt_1_* 电视条命中
    expect(ids.some(id => Number(id.replace('GEN_YZFULL_', '')) >= 113 && Number(id.replace('GEN_YZFULL_', '')) <= 120)).toBe(false); // cf_0 灶台条不产
  });

  it('诚实缺省：无房间（无家具）→ 无任何 YZFULL 命中', () => {
    const evs = evidenceFor(makeInput([]));
    expect(evs.filter(e => e.passageId.startsWith('GEN_YZFULL_')).length).toBe(0);
  });
});
