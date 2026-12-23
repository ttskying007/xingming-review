import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

import { calculateTieban, baguaJiazeMethod } from '../../src/engine/tieban/tieban_engine';
import { getAllTiebanClauses } from '../../src/engine/tieban/tieban_clause_index';

// ═══════════════════════════════════════════════════════════
// 铁板条文端到端匹配验证
// ═══════════════════════════════════════════════════════════

describe('铁板条文端到端匹配验证', () => {
  // ── 八卦加则法 baseId 范围验证 ──────────────────────────

  it('八卦加则法默认模式baseId应落入destiny域(3000-7999)', () => {
    // 甲子年丙寅月丁酉日丙午时
    const result = calculateTieban({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
    });

    const baseId = result.baguaJiaze.baseId;
    expect(baseId).toBeGreaterThanOrEqual(3000);
    expect(baseId).toBeLessThanOrEqual(7999);
  });

  it('八卦加则法默认模式clauseIds应全部在destiny域(3000-7999)内', () => {
    const result = calculateTieban({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
    });

    const clauseIds = result.baguaJiaze.clauseIds;
    expect(clauseIds.length).toBeGreaterThan(0);
    for (const id of clauseIds) {
      expect(id).toBeGreaterThanOrEqual(3000);
      expect(id).toBeLessThanOrEqual(7999);
    }
  });

  // ── 多组命盘验证baseId范围 ──────────────────────────────

  const testCases = [
    { name: '甲子年午时', data: { yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午' } },
    { name: '庚午年巳时', data: { yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申', dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳' } },
    { name: '乙卯年酉时', data: { yearGan: '乙', yearZhi: '卯', monthGan: '丁', monthZhi: '亥', dayGan: '己', dayZhi: '未', hourGan: '癸', hourZhi: '酉' } },
    { name: '戊辰年辰时', data: { yearGan: '戊', yearZhi: '辰', monthGan: '戊', monthZhi: '午', dayGan: '丙', dayZhi: '寅', hourGan: '壬', hourZhi: '辰' } },
    { name: '壬申年寅时', data: { yearGan: '壬', yearZhi: '申', monthGan: '壬', monthZhi: '寅', dayGan: '庚', dayZhi: '午', hourGan: '戊', hourZhi: '寅' } },
  ];

  for (const tc of testCases) {
    it(`[${tc.name}] baguaJiaze baseId应在3000-7999范围内`, () => {
      const result = calculateTieban(tc.data);
      const baseId = result.baguaJiaze.baseId;
      expect(baseId).toBeGreaterThanOrEqual(3000);
      expect(baseId).toBeLessThanOrEqual(7999);
    });

    it(`[${tc.name}] baguaJiaze clauseIds应全部在3000-7999范围内`, () => {
      const result = calculateTieban(tc.data);
      for (const id of result.baguaJiaze.clauseIds) {
        expect(id).toBeGreaterThanOrEqual(3000);
        expect(id).toBeLessThanOrEqual(7999);
      }
    });
  }

  // ── 六亲属相条文验证 ────────────────────────────────────

  it('六亲属相条文应有204条且包含属相关键词', () => {
    const clauses = getAllTiebanClauses();
    const kinshipClauses = clauses.filter(c =>
      c.keywords && c.keywords.length > 0
    );
    // 验证至少有200条含关键词的条文
    expect(kinshipClauses.length).toBeGreaterThanOrEqual(200);

    // 验证属鼠条文存在
    const ratClauses = kinshipClauses.filter(c =>
      c.keywords?.includes('鼠') || c.clause?.includes('鼠')
    );
    expect(ratClauses.length).toBeGreaterThan(0);

    // 验证12生肖均有对应条文
    const zodiacs = ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'];
    for (const z of zodiacs) {
      const zClauses = kinshipClauses.filter(c =>
        c.keywords?.includes(z) || c.clause?.includes(z)
      );
      expect(zClauses.length).toBeGreaterThan(0);
    }
  });

  it('父亲域条文(含六亲专项)应包含属相关键词', () => {
    const clauses = getAllTiebanClauses();
    // 父亲域包含两个范围：主条文域(1000-1399) + 六亲专项域(50001-50024)
    const fatherClauses = clauses.filter(c =>
      (c.domain === 'father') && c.keywords && c.keywords.length > 0
    );
    expect(fatherClauses.length).toBeGreaterThan(0);
  });

  // ── 条文匹配完整性验证 ──────────────────────────────────

  it('calculateTieban输出条文应有合理confidence', () => {
    const result = calculateTieban({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
    });

    expect(result.clauses.length).toBeGreaterThan(0);
    for (const c of result.clauses) {
      expect(c.confidence).toBeGreaterThan(0);
      expect(c.confidence).toBeLessThanOrEqual(1);
      expect(c.id).toBeGreaterThan(0);
      expect(c.clause).toBeTruthy();
    }
  });

  it('calculateTieban条文domain应为合法值', () => {
    const validDomains = ['father', 'mother', 'spouse', 'children', 'sibling', 'destiny', 'annual', 'special'];
    const result = calculateTieban({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
    });

    for (const c of result.clauses) {
      expect(validDomains).toContain(c.domain);
    }
  });

  // ── 传统两段式验证 ──────────────────────────────────────

  it('传统两段式baguaJiaze baseId应在合理范围内', () => {
    // 传统两段式：group1(11-88) × 100 + group2(11-88) = 1111 ~ 8888
    const result = baguaJiazeMethod(0, 0, 50, true); // 乾乾卦
    expect(result.baseId).toBeGreaterThanOrEqual(1000);
    expect(result.baseId).toBeLessThanOrEqual(9000);
  });
});
