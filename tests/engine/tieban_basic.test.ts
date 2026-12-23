import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

describe('Tieban Engine', () => {
  it('should have 16924 traditional clauses', async () => {
    const { loadFullClauses } = await import('../../src/engine/tieban/tieban_clauses_full');
    const clauses = loadFullClauses();
    expect(clauses.length).toBe(16924);
  });

  it('all clauses should have traditional sourceVerification', async () => {
    const { loadFullClauses } = await import('../../src/engine/tieban/tieban_clauses_full');
    const clauses = loadFullClauses();
    const nonTraditional = clauses.filter(
      c => c.sourceVerification !== 'traditional'
    );
    expect(nonTraditional.length).toBe(0);
  });

  it('clause IDs should be in valid range', async () => {
    const { loadFullClauses, getFullIdRange } = await import('../../src/engine/tieban/tieban_clauses_full');
    const clauses = loadFullClauses();
    const range = getFullIdRange();
    expect(range.min).toBeGreaterThanOrEqual(1001);
    expect(range.max).toBeLessThanOrEqual(20200);
    for (const clause of clauses) {
      expect(clause.id).toBeGreaterThanOrEqual(range.min);
      expect(clause.id).toBeLessThanOrEqual(range.max);
    }
  });

  it('should export calculateTieban function', async () => {
    const mod = await import('../../src/engine/tieban/tieban_engine');
    expect(typeof mod.calculateTieban).toBe('function');
  });
});

// ═══════════════════════════════════════════
// 扩充：铁板排盘结果验证（5个算例）
// ═══════════════════════════════════════════

describe('Tieban Engine - 排盘结果验证', () => {
  const testCases = [
    { name: '甲子年午时', data: { yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午' } },
    { name: '庚午年巳时', data: { yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申', dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳' } },
    { name: '乙卯年酉时', data: { yearGan: '乙', yearZhi: '卯', monthGan: '丁', monthZhi: '亥', dayGan: '己', dayZhi: '未', hourGan: '癸', hourZhi: '酉' } },
    { name: '戊辰年辰时', data: { yearGan: '戊', yearZhi: '辰', monthGan: '戊', monthZhi: '午', dayGan: '丙', dayZhi: '寅', hourGan: '壬', hourZhi: '辰' } },
    { name: '壬申年寅时', data: { yearGan: '壬', yearZhi: '申', monthGan: '壬', monthZhi: '寅', dayGan: '庚', dayZhi: '午', hourGan: '戊', hourZhi: '寅' } },
  ];

  for (const tc of testCases) {
    it(`[${tc.name}] calculateTieban输出结构完整`, async () => {
      const { calculateTieban } = await import('../../src/engine/tieban/tieban_engine');
      const result = calculateTieban(tc.data);
      expect(result.taixuanTotal).toBeGreaterThan(0);
      expect(result.xiantianGua).toBeTruthy();
      expect(result.houtianGua).toBeTruthy();
      expect(result.bianYao).toBeGreaterThanOrEqual(1);
      expect(result.bianYao).toBeLessThanOrEqual(6);
      expect(result.kaoKe).toBeDefined();
      expect(typeof result.kaoKe.keNumber).toBe('number');
      expect(result.baguaJiaze).toBeDefined();
      expect(result.clauses.length).toBeGreaterThan(0);
    });
  }
});
