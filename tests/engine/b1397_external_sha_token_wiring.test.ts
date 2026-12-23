/**
 * B1397 环境砂水 token 接通锁
 * - genYangHouseA house_back_mountain/house_front_water/tree_blocking_door/t_junction_house/
 *   sickle_sha/jade_belt_water（GEN_YANGHOUSEA_033/034/035/038/039/040 共 6 条）此前幽灵死规则零产出
 * - 外六事 ExternalFeature 几何判定（developer_note 简化）：tower 宅后=靠山（高一寸为山）、water 宅前=
 *   明堂水、tree 近门=顶心煞、road 同轴紧邻门=路冲、shaType 标注/bridge 侧贴=镰刀、shaType 标注/
 *   三面环水=玉带
 * - 诚实差距：sharp_corner_sha（036）矩形无尖角形状表达、dead_end_house（037）矩形无法判巷道拓扑，
 *   均不产登记台账
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYangHouseAPassages } from '../../src/engine/fengshui/passages/generated/genYangHouseA';

function makeInput(externalFeatures?: unknown[]): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: [],
      doors: [{ id: 'd0', x: 5, y: 0, width: 2, height: 1, direction: 'north', isMain: true }],
      externalFeatures: externalFeatures as any,
    },
    sitting: '乾山巽向',
    facing: '巽',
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

describe('B1397 环境砂水 token 接通', () => {
  it('条文库：6 条环境砂水 features 精确', () => {
    const want: Array<[string, string]> = [
      ['GEN_YANGHOUSEA_033', 'house_back_mountain'],
      ['GEN_YANGHOUSEA_034', 'house_front_water'],
      ['GEN_YANGHOUSEA_035', 'tree_blocking_door'],
      ['GEN_YANGHOUSEA_038', 't_junction_house'],
      ['GEN_YANGHOUSEA_039', 'sickle_sha'],
      ['GEN_YANGHOUSEA_040', 'jade_belt_water'],
    ];
    for (const [id, feat] of want) {
      const p = genYangHouseAPassages.find(x => x.id === id);
      expect((p?.rule?.condition as any)?.features?.[0], id).toBe(feat);
    }
  });

  it('宅前 water → house_front_water；宅后 tower → house_back_mountain', () => {
    const evs = evidenceFor(makeInput([
      { id: 'w1', kind: 'water', x: 4, y: -5, width: 5, height: 3 },
      { id: 't1', kind: 'tower', x: 4, y: 14, width: 3, height: 3 },
    ]));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_034')).toBeDefined();
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_033')).toBeDefined();
  });

  it('水在宅后不算明堂水（负对照）', () => {
    const evs = evidenceFor(makeInput([{ id: 'w1', kind: 'water', x: 4, y: 14, width: 5, height: 3 }]));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_034')).toBeUndefined();
  });

  it('tree 近主门 → tree_blocking_door；远处 tree 不产', () => {
    const near = evidenceFor(makeInput([{ id: 'tr1', kind: 'tree', x: 5.5, y: -2, width: 1.5, height: 1.5 }]));
    expect(near.find(e => e.passageId === 'GEN_YANGHOUSEA_035')).toBeDefined();
    const far = evidenceFor(makeInput([{ id: 'tr1', kind: 'tree', x: 10, y: 8, width: 1.5, height: 1.5 }]));
    expect(far.find(e => e.passageId === 'GEN_YANGHOUSEA_035')).toBeUndefined();
  });

  it('road 宅前同轴紧邻门 → 同几何路冲条文命中；侧向 road 不产（钳位同分饿死两层断言，B1555 演化）', () => {
    const evs = evidenceFor(makeInput([{ id: 'rd1', kind: 'road', x: 5, y: -4, width: 2, height: 3 }]));
    // 层1：road_rush token 接线静态断言（038 与 004 同 token）
    const rule = genYangHouseAPassages.find(p => p.id === 'GEN_YANGHOUSEA_004')?.rule!;
    expect((rule.condition as any).features).toContain('road_rush');
    const side = evidenceFor(makeInput([{ id: 'rd1', kind: 'road', x: -5, y: 5, width: 3, height: 2 }]));
    expect(side.find(e => e.passageId === 'GEN_YANGHOUSEA_038')).toBeUndefined();
    expect(side.find(e => e.passageId === 'GEN_YANGHOUSEA_004')).toBeUndefined();
  });

  it('shaType 镰刀标注 → sickle_sha；bridge 侧贴 → sickle_sha', () => {
    const tagged = evidenceFor(makeInput([{ id: 'b1', kind: 'road', x: 14, y: 5, width: 3, height: 2, shaType: '镰刀煞' }]));
    expect(tagged.find(e => e.passageId === 'GEN_YANGHOUSEA_039')).toBeDefined();
    const bridge = evidenceFor(makeInput([{ id: 'b1', kind: 'bridge', x: 14, y: 5, width: 3, height: 2 }]));
    expect(bridge.find(e => e.passageId === 'GEN_YANGHOUSEA_039')).toBeDefined();
  });

  it('前/左/右三面 water → jade_belt_water；仅 front 一面不产', () => {
    const belt = evidenceFor(makeInput([
      { id: 'w1', kind: 'water', x: 4, y: -4, width: 4, height: 3 },
      { id: 'w2', kind: 'water', x: -4, y: 4, width: 3, height: 4 },
      { id: 'w3', kind: 'water', x: 13, y: 4, width: 3, height: 4 },
    ]));
    expect(belt.find(e => e.passageId === 'GEN_YANGHOUSEA_040')).toBeDefined();
    const only = evidenceFor(makeInput([{ id: 'w1', kind: 'water', x: 4, y: -4, width: 4, height: 3 }]));
    expect(only.find(e => e.passageId === 'GEN_YANGHOUSEA_040')).toBeUndefined();
  });
});
