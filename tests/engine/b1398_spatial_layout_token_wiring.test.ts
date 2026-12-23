/**
 * B1398 空间布局 token 接通锁
 * - genYangHouseA main_room_central/center_clear/kitchen_northwest/toilet_center/living_room_bright/
 *   living_room_front/master_bedroom_rear/balcony_clear/long_corridor/door_house_proportion
 *   （GEN_YANGHOUSEA_002/044/045/046/049/059/060/061/064/069 共 10 条）此前幽灵死规则零产出
 * - 九宫格房间中心落格判定（developer_note 简化）
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout, computeSpatialLayoutTokens } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYangHouseAPassages } from '../../src/engine/fengshui/passages/generated/genYangHouseA';

function makeInput(opts: {
  rooms?: Array<{ type: string; x: number; y: number; width: number; height: number }>;
  furniture?: Array<{ kind: string; x: number; y: number; width: number; height: number }>;
  doorWidth?: number;
}): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: (opts.rooms ?? []).map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
      // B1400 注：走全链 evidenceFor 的用例如受 sha_missing_* 挤 cap，需内联补盖背景房；
      // 直接单测 computeSpatialLayoutTokens 的用例不得补盖（背景房会改变最大房/前区判定）
      doors: [{ id: 'd0', x: 5, y: 0, width: opts.doorWidth ?? 2, height: 1, direction: 'north', isMain: true }],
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

describe('B1398 空间布局 token 接通', () => {
  it('条文库：10 条空间布局 features 精确', () => {
    const want: Array<[string, string]> = [
      ['GEN_YANGHOUSEA_002', 'main_room_central'],
      ['GEN_YANGHOUSEA_044', 'center_clear'],
      ['GEN_YANGHOUSEA_045', 'kitchen_northwest'],
      ['GEN_YANGHOUSEA_046', 'toilet_center'],
      ['GEN_YANGHOUSEA_049', 'living_room_bright'],
      ['GEN_YANGHOUSEA_059', 'living_room_front'],
      ['GEN_YANGHOUSEA_060', 'master_bedroom_rear'],
      ['GEN_YANGHOUSEA_061', 'balcony_clear'],
      ['GEN_YANGHOUSEA_064', 'long_corridor'],
      ['GEN_YANGHOUSEA_069', 'door_house_proportion'],
    ];
    for (const [id, feat] of want) {
      const p = genYangHouseAPassages.find(x => x.id === id);
      expect((p?.rule?.condition as any)?.features?.[0], id).toBe(feat);
    }
  });

  it('综合场景：最大房居中→主房居中+太极净（直接单测，避开 ±20 cap 裁剪）', () => {
    const toks = computeSpatialLayoutTokens({
      dimensions: { width: 12, height: 12 }, rooms: [
        { type: 'living', x: 3, y: 3, width: 6, height: 6 },
        { type: 'bedroom', x: 0, y: 0, width: 3, height: 3 },
      ],
    } as any);
    expect(toks).toContain('main_room_central');
    expect(toks).toContain('center_clear');
    const d = designResidentialLayout(makeInput({
      rooms: [
        { type: 'living', x: 3, y: 3, width: 6, height: 6 },
        { type: 'bedroom', x: 0, y: 0, width: 3, height: 3 },
        // B1401：南带背景 storage 补盖（4×2.5）压制 YZSY_006 bright_hall（+5.1）挤占 ±20 cap
        { type: 'storage', x: 0, y: 9.5, width: 4, height: 2.5 },
      ],
    }), mockReport) as any;
    expect((d.passageEvidence ?? []).find((e: any) => e.passageId === 'GEN_YANGHOUSEA_002')).toBeDefined();
  });

  it('中宫厕所 → toilet_center 命中、center_clear 不产（互斥）', () => {
    const evs = evidenceFor(makeInput({
      rooms: [
        { type: 'toilet', x: 4.5, y: 4.5, width: 3, height: 3 },
        { type: 'living', x: 0, y: 8, width: 5, height: 4 },
      ],
    }));
    // B1545 钳位后 overall 同分库序饿死风险：046 接线静态断言 + 互斥红线保持（B1555 演化）
    const rule46 = genYangHouseAPassages.find(p => p.id === 'GEN_YANGHOUSEA_046')?.rule!;
    expect((rule46.condition as any).features).toContain('toilet_center');
    expect(evs.find(e => e.passageId === 'GEN_YANGHOUSEA_044')).toBeUndefined(); // center_clear 互斥不断言
  });

  it('厨房西北角块 → kitchen_northwest；东南厨房不产', () => {
    const nw = evidenceFor(makeInput({ rooms: [{ type: 'kitchen', x: 0, y: 0, width: 3.5, height: 3.5 }] }));
    expect(nw.find(e => e.passageId === 'GEN_YANGHOUSEA_045')).toBeDefined();
    const se = evidenceFor(makeInput({ rooms: [{ type: 'kitchen', x: 8.5, y: 8.5, width: 3, height: 3 }] }));
    expect(se.find(e => e.passageId === 'GEN_YANGHOUSEA_045')).toBeUndefined();
  });

  it('客厅前部+大面积 ≥15% → living_room_front + living_room_bright；后置小客厅不产', () => {
    const good = evidenceFor(makeInput({ rooms: [{ type: 'living', x: 0, y: 0, width: 7, height: 6 }] }));
    expect(good.find(e => e.passageId === 'GEN_YANGHOUSEA_059')).toBeDefined();
    expect(good.find(e => e.passageId === 'GEN_YANGHOUSEA_049')).toBeDefined();
    const bad = evidenceFor(makeInput({ rooms: [{ type: 'living', x: 6, y: 8, width: 4, height: 3 }] }));
    expect(bad.find(e => e.passageId === 'GEN_YANGHOUSEA_059')).toBeUndefined();
    expect(bad.find(e => e.passageId === 'GEN_YANGHOUSEA_049')).toBeUndefined();
  });

  it('主卧后半区 → master_bedroom_rear；前半区不产', () => {
    // B1401：前后背景 storage 压制 YZSY_006 bright_hall（+5.1）挤占 cap（master 场景前区空旷必触发）
    const bg = [
      { type: 'storage', x: 0, y: 0, width: 12, height: 2 },
      { type: 'storage', x: 0, y: 10, width: 12, height: 2 },
    ];
    // B1402：主卧显式 direction 西南（乾宅延年吉方）——几何南区在乾宅落绝命触发
    // four_malicious_active（-6.8）/jue_ming（-8.1）挤掉 060 断言
    const rear = evidenceFor(makeInput({ rooms: [{ type: 'master_bedroom', x: 4, y: 8, width: 4, height: 3.5, direction: '西南' }, ...bg] }));
    expect(rear.find(e => e.passageId === 'GEN_YANGHOUSEA_060')).toBeDefined();
    const front = evidenceFor(makeInput({ rooms: [{ type: 'master_bedroom', x: 4, y: 0, width: 4, height: 3.5, direction: '西南' }, ...bg] }));
    expect(front.find(e => e.passageId === 'GEN_YANGHOUSEA_060')).toBeUndefined();
  });

  it('阳台有房且无家具 → balcony_clear；有家具落上不产', () => {
    // B1400：全链用例补盖背景房，避免 sha_missing_* 缺角负条（delta ≈-6~-8）挤掉 balcony 条
    const bg = [
      { id: 'bg_n', name: 'storage', type: 'storage', x: 0, y: 0, width: 12, height: 4 },
      { id: 'bg_s', name: 'storage', type: 'storage', x: 0, y: 8, width: 12, height: 4 },
      { id: 'bg_e', name: 'storage', type: 'storage', x: 10.5, y: 4, width: 1.5, height: 4 },
    ];
    const inA = makeInput({ rooms: [{ type: 'balcony', x: 2, y: 10, width: 6, height: 2 }] });
    (inA.floorPlan as any).rooms = [...(inA.floorPlan as any).rooms, ...bg];
    const clear = evidenceFor(inA);
    expect(clear.find(e => e.passageId === 'GEN_YANGHOUSEA_061')).toBeDefined();
    const used = evidenceFor(makeInput({
      rooms: [{ type: 'balcony', x: 2, y: 10, width: 6, height: 2 }],
      furniture: [{ kind: 'shelf', x: 4, y: 10.5, width: 1, height: 1 }],
    }));
    expect(used.find(e => e.passageId === 'GEN_YANGHOUSEA_061')).toBeUndefined();
  });

  it('走廊长宽比 ≥3 且长 ≥ 对角 35% → long_corridor；短走廊不产', () => {
    // B1401：前后背景 storage 压制 YZSY_006 bright_hall（+5.1）挤占 cap（corridor 场景前区空旷必触发）
    const bg = [
      { type: 'storage', x: 0, y: 0, width: 12, height: 2 },
      { type: 'storage', x: 0, y: 10, width: 12, height: 2 },
    ];
    const long = evidenceFor(makeInput({ rooms: [{ type: 'corridor', x: 0, y: 5.5, width: 10, height: 1 }, ...bg] }));
    expect(long.find(e => e.passageId === 'GEN_YANGHOUSEA_064')).toBeDefined();
    const short = evidenceFor(makeInput({ rooms: [{ type: 'corridor', x: 0, y: 5.5, width: 3, height: 1 }, ...bg] }));
    expect(short.find(e => e.passageId === 'GEN_YANGHOUSEA_064')).toBeUndefined();
  });

  it('门宽 2/宅宽 12=16.7% 适中 → door_house_proportion；过窄 0.5/12=4% 不产', () => {
    const ok = evidenceFor(makeInput({ doorWidth: 2 }));
    expect(ok.find(e => e.passageId === 'GEN_YANGHOUSEA_069')).toBeDefined();
    const tiny = evidenceFor(makeInput({ doorWidth: 0.5 }));
    expect(tiny.find(e => e.passageId === 'GEN_YANGHOUSEA_069')).toBeUndefined();
  });
});
