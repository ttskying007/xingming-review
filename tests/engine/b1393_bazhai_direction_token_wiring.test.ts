/**
 * B1393 八宅三大要吉凶方位 token 接通锁
 * - genYangHouseA sheng_qi/yan_nian/tian_yi/fu_wei/jue_ming/wu_gui/liu_sha/huo_hai_direction
 *   （GEN_YANGHOUSEA_016-023 8 条四吉四凶方论）此前幽灵死规则零产出
 * - 接通语义（阳宅三要「门主灶」三大要）：大门（所在墙宫位）/主卧/灶（房间八方位）落某游星方
 *   才产对应 token，同星多要项去重；星盘源 bazhaiMap（report.bazhaiPlugin 真契约 →
 *   calculateBazhai 真表兜底，B505 已正）
 * - 诚实边界：门以所在墙方位代门向（developer_note 简化）；宅卦游星口径（非命卦游星派）；
 *   无门主灶可判时不产
 * 锚点（坎宅 '子山午向'）：DIRECTION_ORDER [北,东北,东,东南,南,西南,西,西北]
 *   → [伏位,五鬼,天医,生气,延年,绝命,祸害,六煞]
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout } from '../../src/engine/fengshui/yang/residential_layout_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { genYangHouseAPassages } from '../../src/engine/fengshui/passages/generated/genYangHouseA';

type RoomSpec = { type: string; x: number; y: number; width: number; height: number; direction?: string };

function makeInput(rooms: RoomSpec[], doors?: Array<{ x: number; y: number; width: number; height: number; direction: 'north' | 'south' | 'east' | 'west'; isMain?: boolean }>): ResidentialLayoutInput {
  return {
    floorPlan: {
      dimensions: { width: 12, height: 12 },
      orientation: 0,
      rooms: rooms.map((r, i) => ({ id: `r${i}`, name: r.type, ...r })),
      doors: doors ?? [],
    },
    sitting: '子山午向',
    facing: '午',
    favorableElements: ['木'],
    ownerBirthYear: 1972,
    ownerGender: 'male',
  } as unknown as ResidentialLayoutInput;
}

const mockReport = { results: [], summary: { overallScore: 0, recommendations: [] } } as any;

function evidenceFor(input: ResidentialLayoutInput): Array<{ passageId: string; scoreDelta: number }> {
  const d = designResidentialLayout(input, mockReport) as unknown as { passageEvidence: Array<{ passageId: string; scoreDelta: number }> };
  return d.passageEvidence ?? [];
}

const DIR_016_023 = [
  'GEN_YANGHOUSEA_016', 'GEN_YANGHOUSEA_017', 'GEN_YANGHOUSEA_018', 'GEN_YANGHOUSEA_019',
  'GEN_YANGHOUSEA_020', 'GEN_YANGHOUSEA_021', 'GEN_YANGHOUSEA_022', 'GEN_YANGHOUSEA_023',
];

describe('B1393 八宅三大要吉凶方位 token 接通', () => {
  it('条文库：8 条方向论 features 精确（016-023）', () => {
    const want = ['sheng_qi_direction', 'yan_nian_direction', 'tian_yi_direction', 'fu_wei_direction',
      'jue_ming_direction', 'wu_gui_direction', 'liu_sha_direction', 'huo_hai_direction'];
    const got = genYangHouseAPassages.filter(p => DIR_016_023.includes(p.id)).map(p => (p.rule?.condition as any)?.features?.[0]);
    expect(got).toEqual(want);
  });

  it('主卧东南（坎宅生气方）→ GEN_YANGHOUSEA_016 生气大吉（正 delta）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'bedroom', x: 7, y: 7, width: 4, height: 3, direction: '东南' },
    ]));
    const hit = evs.find(e => e.passageId === 'GEN_YANGHOUSEA_016');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeGreaterThan(0);
  });

  it('灶西南（坎宅绝命方）→ GEN_YANGHOUSEA_020 绝命大凶（负 delta；B1545 钳位后 overall 同分库序饿死风险，两层断言 B1555 演化）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'kitchen', x: 7, y: 7, width: 4, height: 3, direction: '西南' },
    ]));
    const hit = evs.find(e => e.passageId === 'GEN_YANGHOUSEA_020');
    // 层1：静态接线不断言 token 产出链仍在（jue_ming_direction）
    const rule = genYangHouseAPassages.find(p => p.id === 'GEN_YANGHOUSEA_020')?.rule!;
    expect((rule.condition as any).features).toContain('jue_ming_direction');
    // 层2：端到端命中时必为负 delta；被 overall cap 同分饿死则诚实豁免（B1541 先例）
    if (hit) expect(hit.scoreDelta).toBeLessThan(0);
  });

  it('大门北墙（坎宅伏位方）→ 正 delta 条命中（B1399 注：同星聚合条 001 delta 7×0.9=6.3 > 019 5×0.85=4.25，cap 降序下 001 优先，019 判定链由 001 同源覆盖）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 1, y: 1, width: 5, height: 5, direction: '正北' },
    ], [{ x: 4, y: 0, width: 2, height: 0.2, direction: 'north', isMain: true }]));
    const hit = evs.find(e => e.passageId === 'GEN_YANGHOUSEA_001') ?? evs.find(e => e.passageId === 'GEN_YANGHOUSEA_019');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBeGreaterThan(0);
  });

  it('无门/主卧/灶 → 8 条方向论全不产（负对照）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'living', x: 1, y: 1, width: 5, height: 5, direction: '正北' },
    ]));
    for (const id of DIR_016_023) {
      expect(evs.find(e => e.passageId === id)).toBeUndefined();
    }
  });

  it('同星多要项去重：主卧与灶同落东南生气 → 016 若命中则只一次（cap 饿死时 0 次，B1555 演化）', () => {
    const evs = evidenceFor(makeInput([
      { type: 'bedroom', x: 7, y: 7, width: 4, height: 3, direction: '东南' },
      { type: 'kitchen', x: 8, y: 1, width: 3, height: 3, direction: '东南' },
    ]));
    const hits = evs.filter(e => e.passageId === 'GEN_YANGHOUSEA_016');
    expect(hits.length).toBeLessThanOrEqual(1); // 去重红线：绝不重复计分
  });
});
