/**
 * B1402 阳宅三要旺方/命卦 token 接通锁（computeSanyaoBazhaiTokens）
 * - yangzhaiSanyao 六条：door_facing_prosperous（YZSY_004 门开生旺）、stove_in_prosperous（YZSY_013 灶位生旺）、
 *   stove_facing_auspicious（YZSY_015 灶口三吉）、four_auspicious_active（YZSY_016 门主灶全四吉）、
 *   four_malicious_active（YZSY_017 任一犯四凶）、life_house_match（YZSY_018 命宅东西四相配）
 * - 游星源：bazhaiMap（真八宅盘 extractBazhaiStars → calculateBazhai 兑底，B505 已正）；测试用乾宅真表：
 *   乾宅（歌诀 乾六天五祸绝延生）：西=生气 西南=延年 东北=天医 西北=伏位 北=六煞 东=五鬼 东南=祸害 南=绝命
 * - 诚实边界：灶口朝向无独立字段（显式 direction 视为灶口、几何视为灶位）；无命主参数/坐山未知不产命宅配
 */
import { describe, it, expect } from 'vitest';
import { designResidentialLayout, computeSanyaoBazhaiTokens } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';
import type { ResidentialLayoutInput } from '../../src/engine/fengshui/yang/residential_layout_engine';
import { yangzhaiSanyaoPassages } from '../../src/engine/fengshui/passages/yangzhai_sanyao';

const QIAN_MAP: Record<string, string> = {
  '正西': '生气', '西南': '延年', '东北': '天医', '西北': '伏位',
  '正北': '六煞', '正东': '五鬼', '东南': '祸害', '正南': '绝命',
};

function fp(rooms: any[], doors: any[] = []) {
  return { dimensions: { width: 12, height: 12 }, orientation: 0, rooms, doors, windows: [], externalFeatures: [] } as any;
}

describe('B1402 三要旺方/命卦 token 接通', () => {
  it('条文库：六条 feature 与预期一致（YZSY_004/013/015/016/017/018）', () => {
    const want: Array<[string, string]> = [
      ['YZSY_004', 'door_facing_prosperous'],
      ['YZSY_013', 'stove_in_prosperous'],
      ['YZSY_015', 'stove_facing_auspicious'],
      ['YZSY_016', 'four_auspicious_active'],
      ['YZSY_017', 'four_malicious_active'],
      ['YZSY_018', 'life_house_match'],
    ];
    for (const [id, feat] of want) {
      const p = yangzhaiSanyaoPassages.find(x => x.id === id);
      expect((p?.rule?.condition as any)?.features?.[0], id).toBe(feat);
    }
  });

  it('门开生气 → door_facing_prosperous；灶显式东北 → 灶位生旺+灶口三吉；无主卧不产四吉聚合', () => {
    const toks = computeSanyaoBazhaiTokens(fp([
      { id: 'k1', name: 'kitchen', type: 'kitchen', x: 8, y: 8, width: 3, height: 3, direction: '东北' },
    ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]), QIAN_MAP);
    expect(toks).toContain('door_facing_prosperous');
    expect(toks).toContain('stove_in_prosperous');
    expect(toks).toContain('stove_facing_auspicious');
    expect(toks).not.toContain('four_auspicious_active');
    expect(toks).not.toContain('four_malicious_active');
  });

  it('四吉全聚：门生气+主卧延年+灶天医 → four_auspicious_active 且无四凶', () => {
    const toks = computeSanyaoBazhaiTokens(fp([
      { id: 'm1', name: 'master_bedroom', type: 'master_bedroom', x: 4, y: 0, width: 4, height: 4, direction: '西南' },
      { id: 'k1', name: 'kitchen', type: 'kitchen', x: 8, y: 8, width: 3, height: 3, direction: '东北' },
    ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]), QIAN_MAP);
    expect(toks).toContain('four_auspicious_active');
    expect(toks).toContain('door_facing_prosperous');
    expect(toks).toContain('stove_in_prosperous');
    expect(toks).toContain('stove_facing_auspicious');
    expect(toks).not.toContain('four_malicious_active');
  });

  it('灶犯五鬼 → four_malicious_active；灶位/灶口均不产吉；门灶吉灶凶则聚合不产', () => {
    const toks = computeSanyaoBazhaiTokens(fp([
      { id: 'm1', name: 'master_bedroom', type: 'master_bedroom', x: 4, y: 0, width: 4, height: 4, direction: '西南' },
      { id: 'k1', name: 'kitchen', type: 'kitchen', x: 0, y: 0, width: 3, height: 3, direction: '正东' },
    ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]), QIAN_MAP);
    expect(toks).toContain('four_malicious_active');
    expect(toks).not.toContain('stove_in_prosperous');
    expect(toks).not.toContain('stove_facing_auspicious');
    expect(toks).not.toContain('four_auspicious_active');
    expect(toks).toContain('door_facing_prosperous');
  });

  it('伏位灶口：灶位生旺产（四吉含伏位）但灶口三吉不产（条文不含伏位）', () => {
    const toks = computeSanyaoBazhaiTokens(fp([
      { id: 'k1', name: 'kitchen', type: 'kitchen', x: 8, y: 8, width: 3, height: 3, direction: '西北' },
    ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]), QIAN_MAP);
    expect(toks).toContain('stove_in_prosperous');
    expect(toks).not.toContain('stove_facing_auspicious');
  });

  it('灶位几何兜底：无显式 direction 西北角厨房 → 伏位 → stove_in_prosperous', () => {
    const toks = computeSanyaoBazhaiTokens(fp([
      { id: 'k1', name: 'kitchen', type: 'kitchen', x: 0, y: 0, width: 3, height: 3 },
    ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]), QIAN_MAP);
    expect(toks).toContain('stove_in_prosperous');
    expect(toks).not.toContain('stove_facing_auspicious');
  });

  it('命宅相配：1985 男（乾命西四）+乾宅 → life_house_match；坎宅（东四）不产；无命主参数不产', () => {
    const ok = computeSanyaoBazhaiTokens(fp([]), QIAN_MAP, 1985, 'male', '乾山巽向');
    expect(ok).toContain('life_house_match');
    const bad = computeSanyaoBazhaiTokens(fp([]), QIAN_MAP, 1985, 'male', '子山午向');
    expect(bad).not.toContain('life_house_match');
    const noOwner = computeSanyaoBazhaiTokens(fp([]), QIAN_MAP);
    expect(noOwner).not.toContain('life_house_match');
  });

  it('诚实不产：bazhaiMap 缺游星方位时不产吉凶聚合', () => {
    const toks = computeSanyaoBazhaiTokens(fp([
      { id: 'k1', name: 'kitchen', type: 'kitchen', x: 8, y: 8, width: 3, height: 3, direction: '东北' },
    ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]), {});
    expect(toks).not.toContain('door_facing_prosperous');
    expect(toks).not.toContain('stove_in_prosperous');
    expect(toks).not.toContain('four_malicious_active');
  });

  it('端到端：designResidentialLayout 产出条文证据（乾宅西门）', () => {
    const input = {
      floorPlan: fp([
        { id: 'm1', name: 'master_bedroom', type: 'master_bedroom', x: 4, y: 0, width: 4, height: 4, direction: '西南' },
        { id: 'k1', name: 'kitchen', type: 'kitchen', x: 8, y: 8, width: 3, height: 3, direction: '东北' },
      ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]),
      sitting: '乾山巽向',
      facing: '巽',
      favorableElements: ['木'],
      ownerBirthYear: 1985,
      ownerGender: 'male',
    } as unknown as ResidentialLayoutInput;
    const d = designResidentialLayout(input, { results: [], summary: { overallScore: 0, recommendations: [] } } as any) as any;
    // 【B1541 演化】YZSY 钳位后 YZSY_004 +4×0.75=3 在 overall ±20 cap 排序中被 GEN 高 delta 遮蔽（cap 前匹配正常，下 it 验证）；链路接通以 passageEvidence 非空验证
    expect((d.passageEvidence ?? []).length).toBeGreaterThan(0);
  });

  it('cap 前匹配：YZSY_004 门开生旺证据可用（B1541 演化）', () => {
    const toks = computeSanyaoBazhaiTokens(fp([
      { id: 'm1', name: 'master_bedroom', type: 'master_bedroom', x: 4, y: 0, width: 4, height: 4, direction: '西南' },
      { id: 'k1', name: 'kitchen', type: 'kitchen', x: 8, y: 8, width: 3, height: 3, direction: '东北' },
    ], [{ id: 'd0', x: 0, y: 5, width: 1, height: 2, direction: 'west', isMain: true }]), QIAN_MAP);
    expect(toks).toContain('door_facing_prosperous');
    const evs = executePassageRules({ type: 'yang', sitting: '乾山巽向', facing: '巽',
      yangFeatures: ['residential', ...toks] } as any);
    expect(evs.some((e: any) => e.passageId === 'YZSY_004' && e.scoreDelta > 0)).toBe(true);
  });
});
