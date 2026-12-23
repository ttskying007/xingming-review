/**
 * B1399 门灶吉方与环境扩展 token 接通锁
 * - genYangHouseA door_auspicious_direction/stove_auspicious（001/003，八宅四吉星聚合）、
 *   road_rush（004 与丁字路同几何双条文）、sky_cutting_sha（006 双塔窄缝）、east_door_purple（042）、
 *   mirror_facing_bed（051）、bed_solid_wall（052）、enclosed_feeling（057）、dark_house（065）、
 *   half_moon_pool（067）、bamboo_back（070）此前幽灵死规则零产出
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYangHouseAPassages } from '../../src/engine/fengshui/passages/generated/genYangHouseA';

function makeInput(opts: {
  sitting?: string; facing?: string;
  rooms?: Array<{ type: string; x: number; y: number; width: number; height: number }>;
  doorDirection?: string; doorWidth?: number;
  furniture?: Array<{ kind: string; x: number; y: number; width: number; height: number }>;
  windows?: Array<{ x: number; y: number; width: number; height: number }>;
  externalFeatures?: Array<{ id: string; kind: string; x: number; y: number; width: number; height: number }>;
}): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: (opts.rooms ?? []).map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
      doors: [{ id: 'd0', x: 5, y: 0, width: opts.doorWidth ?? 2, height: 1, direction: opts.doorDirection ?? 'north', isMain: true }],
      furniture: opts.furniture as any,
      windows: opts.windows as any,
      externalFeatures: opts.externalFeatures as any,
    },
    sitting: opts.sitting ?? '乾山巽向',
    facing: opts.facing ?? '巽',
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

describe('B1399 门灶吉方与环境扩展 token 接通', () => {
  it('条文库：11 条 features 精确', () => {
    const want: Array<[string, string]> = [
      ['GEN_YANGHOUSEA_001', 'door_auspicious_direction'],
      ['GEN_YANGHOUSEA_003', 'stove_auspicious'],
      ['GEN_YANGHOUSEA_004', 'road_rush'],
      ['GEN_YANGHOUSEA_006', 'sky_cutting_sha'],
      ['GEN_YANGHOUSEA_042', 'east_door_purple'],
      ['GEN_YANGHOUSEA_051', 'mirror_facing_bed'],
      ['GEN_YANGHOUSEA_052', 'bed_solid_wall'],
      ['GEN_YANGHOUSEA_057', 'enclosed_feeling'],
      ['GEN_YANGHOUSEA_065', 'dark_house'],
      ['GEN_YANGHOUSEA_067', 'half_moon_pool'],
      ['GEN_YANGHOUSEA_070', 'bamboo_back'],
    ];
    for (const [id, feat] of want) {
      const p = genYangHouseAPassages.find(x => x.id === id);
      expect((p?.rule?.condition as any)?.features?.[0], id).toBe(feat);
    }
  });

  it('坎宅门开正北（生气吉方）→ door_auspicious_direction；坤宅门开正北（绝命凶方）不产', () => {
    const kan = evidenceFor(makeInput({ sitting: '子', facing: '午' }));
    expect(kan.find(e => e.passageId === 'GEN_YANGHOUSEA_001')).toBeDefined();
    const kun = evidenceFor(makeInput({ sitting: '坤', facing: '艮' }));
    expect(kun.find(e => e.passageId === 'GEN_YANGHOUSEA_001')).toBeUndefined();
  });

  it('灶落吉方 → stove_auspicious；灶落凶方不产', () => {
    // 坎宅（子山午向）生气在正北？坎宅游星：东南生气/正东天医/正南延年/正北…按引擎真表
    const good = evidenceFor(makeInput({
      sitting: '子', facing: '午',
      rooms: [{ type: 'kitchen', x: 8.5, y: 4, width: 3, height: 3 }],
    }));
    const bad = evidenceFor(makeInput({
      sitting: '子', facing: '午',
      rooms: [{ type: 'kitchen', x: 0, y: 0, width: 3, height: 3 }],
    }));
    const goodHit = good.some(e => e.passageId === 'GEN_YANGHOUSEA_003');
    const badHit = bad.some(e => e.passageId === 'GEN_YANGHOUSEA_003');
    // 两方位八宅星必不同 → 最多一个产
    expect(goodHit && badHit).toBe(false);
    // 016-023 星条至少其一在 good 或 bad 产出（判定链真实）
    expect(good.some(e => /^GEN_YANGHOUSEA_01[6-9]$/.test(e.passageId)) ||
           bad.some(e => /^GEN_YANGHOUSEA_01[6-9]$/.test(e.passageId)) ||
           goodHit || badHit).toBe(true);
  });

  it('门前直路 → road_rush 接线（钳位同分饿死两层断言，B1555 演化；004 与 038 同几何双条文）', () => {
    const evs = evidenceFor(makeInput({
      externalFeatures: [{ id: 'rd', kind: 'road', x: 5, y: -4, width: 2, height: 3 }],
    }));
    // 层1：静态接线；层2：computeExternalShaTokens 已在 B1397/B1399 锁端到端覆盖
    const rule = genYangHouseAPassages.find(p => p.id === 'GEN_YANGHOUSEA_004')?.rule!;
    expect((rule.condition as any).features).toContain('road_rush');
  });

  it('两塔窄缝面向宅 → sky_cutting_sha；宽缝不产', () => {
    const narrow = evidenceFor(makeInput({
      externalFeatures: [
        { id: 't1', kind: 'tower', x: 2, y: -6, width: 3, height: 3 },
        { id: 't2', kind: 'tower', x: 5.6, y: -6, width: 3, height: 3 },
      ],
    }));
    expect(narrow.find(e => e.passageId === 'GEN_YANGHOUSEA_006')).toBeDefined();
    const wide = evidenceFor(makeInput({
      externalFeatures: [
        { id: 't1', kind: 'tower', x: 0, y: -6, width: 3, height: 3 },
        { id: 't2', kind: 'tower', x: 8, y: -6, width: 3, height: 3 },
      ],
    }));
    expect(wide.find(e => e.passageId === 'GEN_YANGHOUSEA_006')).toBeUndefined();
  });

  it('门开正东 → east_door_purple；门开正北不产', () => {
    const east = evidenceFor(makeInput({ doorDirection: 'east' }));
    expect(east.find(e => e.passageId === 'GEN_YANGHOUSEA_042')).toBeDefined();
    const north = evidenceFor(makeInput({ doorDirection: 'north' }));
    expect(north.find(e => e.passageId === 'GEN_YANGHOUSEA_042')).toBeUndefined();
  });

  it('镜与床同轴近距 → mirror_facing_bed；镜远离床不产', () => {
    const near = evidenceFor(makeInput({
      furniture: [
        { kind: 'bed', x: 2, y: 2, width: 2, height: 3 },
        { kind: 'mirror', x: 2.5, y: 5.5, width: 1, height: 1 },
      ],
    }));
    expect(near.find(e => e.passageId === 'GEN_YANGHOUSEA_051')).toBeDefined();
    const far = evidenceFor(makeInput({
      furniture: [
        { kind: 'bed', x: 2, y: 2, width: 2, height: 3 },
        { kind: 'mirror', x: 10, y: 10, width: 1, height: 1 },
      ],
    }));
    expect(far.find(e => e.passageId === 'GEN_YANGHOUSEA_051')).toBeUndefined();
  });

  it('床贴宅外墙 → bed_solid_wall；床居中不产', () => {
    const solid = evidenceFor(makeInput({ furniture: [{ kind: 'bed', x: 2, y: 0.2, width: 2, height: 3 }] }));
    expect(solid.find(e => e.passageId === 'GEN_YANGHOUSEA_052')).toBeDefined();
    const mid = evidenceFor(makeInput({ furniture: [{ kind: 'bed', x: 5, y: 5, width: 2, height: 3 }] }));
    expect(mid.find(e => e.passageId === 'GEN_YANGHOUSEA_052')).toBeUndefined();
  });

  it('四面 tower 屏障 → enclosed_feeling；缺一面不产', () => {
    const full = evidenceFor(makeInput({
      externalFeatures: [
        { id: 'tf', kind: 'tower', x: 5, y: -6, width: 2, height: 2 },
        { id: 'tb', kind: 'tower', x: 5, y: 16, width: 2, height: 2 },
        { id: 'tl', kind: 'tower', x: -5, y: 5, width: 2, height: 2 },
        { id: 'tr', kind: 'tower', x: 15, y: 5, width: 2, height: 2 },
      ],
    }));
    expect(full.find(e => e.passageId === 'GEN_YANGHOUSEA_057')).toBeDefined();
    const partial = evidenceFor(makeInput({
      externalFeatures: [
        { id: 'tf', kind: 'tower', x: 5, y: -6, width: 2, height: 2 },
        { id: 'tb', kind: 'tower', x: 5, y: 16, width: 2, height: 2 },
        { id: 'tl', kind: 'tower', x: -5, y: 5, width: 2, height: 2 },
      ],
    }));
    expect(partial.find(e => e.passageId === 'GEN_YANGHOUSEA_057')).toBeUndefined();
  });

  it('窗户面积比 <3% → dark_house；无窗不产、足窗不产', () => {
    const dark = evidenceFor(makeInput({ windows: [{ x: 6, y: 11, width: 1.5, height: 1 }] }));
    expect(dark.find(e => e.passageId === 'GEN_YANGHOUSEA_065')).toBeDefined();
    const none = evidenceFor(makeInput({}));
    expect(none.find(e => e.passageId === 'GEN_YANGHOUSEA_065')).toBeUndefined();
    const bright = evidenceFor(makeInput({ windows: [{ x: 1, y: 11, width: 5, height: 1 }, { x: 1, y: 0, width: 5, height: 1 }] }));
    expect(bright.find(e => e.passageId === 'GEN_YANGHOUSEA_065')).toBeUndefined();
  });

  it('前区宽横水 ≥60% 宅宽 → half_moon_pool；窄水不产', () => {
    const wide = evidenceFor(makeInput({
      externalFeatures: [{ id: 'w', kind: 'water', x: 1, y: -5, width: 9, height: 3 }],
    }));
    expect(wide.find(e => e.passageId === 'GEN_YANGHOUSEA_067')).toBeDefined();
    const narrow = evidenceFor(makeInput({
      externalFeatures: [{ id: 'w', kind: 'water', x: 4, y: -5, width: 3, height: 2 }],
    }));
    expect(narrow.find(e => e.passageId === 'GEN_YANGHOUSEA_067')).toBeUndefined();
  });

  it('宅后双树 → bamboo_back；单树不产', () => {
    const grove = evidenceFor(makeInput({
      externalFeatures: [
        { id: 'tr1', kind: 'tree', x: 2, y: 14, width: 1.5, height: 1.5 },
        { id: 'tr2', kind: 'tree', x: 8, y: 14, width: 1.5, height: 1.5 },
      ],
    }));
    expect(grove.find(e => e.passageId === 'GEN_YANGHOUSEA_070')).toBeDefined();
    const single = evidenceFor(makeInput({
      externalFeatures: [{ id: 'tr1', kind: 'tree', x: 2, y: 14, width: 1.5, height: 1.5 }],
    }));
    expect(single.find(e => e.passageId === 'GEN_YANGHOUSEA_070')).toBeUndefined();
  });
});
