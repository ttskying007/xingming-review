/**
 * B1396 门灶关系 token 接通锁
 * - genYangHouseA facing_doors/door_sees_stove/through_hall_sha/too_many_doors/door_window_aligned
 *   （GEN_YANGHOUSEA_005/008/009/062/063 共 5 条）此前幽灵死规则零产出
 * - 几何判定（developer_note 简化）：两门反向同轴=斗口煞；厨房贴邻/灶家具近门=入门见灶；
 *   门-窗同轴贯通 ≥半边长=穿堂煞（互斥优先），否则门窗对泄；门数 ≥5=门多气散
 * - 诚实差距：stairs_facing_door（GEN_YANGHOUSEA_043）需楼梯数据输入（FurnitureKind/
 *   FloorPlanRoomType 均无楼梯类型），仍不产登记台账不硬凑
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYangHouseAPassages } from '../../src/engine/fengshui/passages/generated/genYangHouseA';

function makeInput(opts: {
  doors?: Array<Partial<{ x: number; y: number; width: number; height: number; direction: string; isMain: boolean }>>;
  windows?: Array<{ x: number; y: number; width: number; height: number }>;
  rooms?: Array<{ type: string; x: number; y: number; width: number; height: number }>;
  furniture?: Array<{ kind: string; x: number; y: number; width: number; height: number }>;
}): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: (opts.rooms ?? []).map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
      doors: (opts.doors ?? []).map((d, i) => ({
        id: `d${i}`, x: 5, y: 0, width: 2, height: 1, direction: 'north', isMain: i === 0, ...d,
      })) as any,
      windows: opts.windows,
      furniture: opts.furniture as any,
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

describe('B1396 门灶关系 token 接通', () => {
  it('条文库：5 条门灶论 features 精确', () => {
    const want: Array<[string, string]> = [
      ['GEN_YANGHOUSEA_005', 'facing_doors'],
      ['GEN_YANGHOUSEA_008', 'door_sees_stove'],
      ['GEN_YANGHOUSEA_009', 'through_hall_sha'],
      ['GEN_YANGHOUSEA_062', 'too_many_doors'],
      ['GEN_YANGHOUSEA_063', 'door_window_aligned'],
    ];
    for (const [id, feat] of want) {
      const p = genYangHouseAPassages.find(x => x.id === id);
      expect((p?.rule?.condition as any)?.features?.[0], id).toBe(feat);
    }
  });

  it('两门南北反向同轴重叠 → facing_doors 命中', () => {
    const evs = evidenceFor(makeInput({
      doors: [
        { x: 5, y: 0, width: 2, height: 1, direction: 'north' },
        { x: 5, y: 11, width: 2, height: 1, direction: 'south' },
      ],
    }));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_005')).toBeDefined();
  });

  it('两门错位不同轴（横向错开）→ facing_doors 不产', () => {
    const evs = evidenceFor(makeInput({
      doors: [
        { x: 0, y: 0, width: 2, height: 1, direction: 'north' },
        { x: 9, y: 11, width: 2, height: 1, direction: 'south' },
      ],
    }));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_005')).toBeUndefined();
  });

  it('主门贴邻厨房（kitchen 距门 ≤ 对角 6%）→ door_sees_stove 命中', () => {
    const evs = evidenceFor(makeInput({
      doors: [{ x: 5, y: 0, width: 2, height: 1, direction: 'north' }],
      rooms: [{ type: 'kitchen', x: 4, y: 1, width: 4, height: 3 }],
    }));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_008')).toBeDefined();
  });

  it('灶家具距门远（对角另一端）→ door_sees_stove 不产', () => {
    const evs = evidenceFor(makeInput({
      doors: [{ x: 5, y: 0, width: 2, height: 1, direction: 'north' }],
      furniture: [{ kind: 'stove', x: 10, y: 10, width: 1.5, height: 1.5 }],
    }));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_008')).toBeUndefined();
  });

  it('门北窗南同轴贯通（y 距 ≥6）→ through_hall_sha 命中且 door_window_aligned 不产（互斥）', () => {
    const evs = evidenceFor(makeInput({
      doors: [{ x: 5, y: 0, width: 2, height: 1, direction: 'north' }],
      windows: [{ x: 5, y: 11, width: 2, height: 1 }],
    }));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_009')).toBeDefined();
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_063')).toBeUndefined();
  });

  it('门北窗南同轴但距离不足半边（贯通弱）→ door_window_aligned 命中且穿堂不产', () => {
    const evs = evidenceFor(makeInput({
      doors: [{ x: 5, y: 0, width: 2, height: 1, direction: 'north' }],
      windows: [{ x: 5, y: 5, width: 2, height: 1 }],
    }));
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_063')).toBeDefined();
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_009')).toBeUndefined();
  });

  it('门数 ≥5 → too_many_doors 命中；4 门不产', () => {
    const mk = (n: number) => makeInput({
      doors: Array.from({ length: n }, (_, i) => ({ x: i * 2.5, y: 0, width: 1.5, height: 1, direction: 'north' as string })),
    });
    expect(evidenceFor(mk(5)).find(e => e.passageId === 'GEN_YANGHOUSEA_062')).toBeDefined();
    expect(evidenceFor(mk(4)).find(e => e.passageId === 'GEN_YANGHOUSEA_062')).toBeUndefined();
  });
});
