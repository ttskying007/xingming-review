import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

describe('Shaozi Engine', () => {
  it('should have 6144 traditional clauses', async () => {
    const { loadFullShaoziClauses } = await import('../../src/engine/shaozi/shaozi_clauses_full');
    const clauses = loadFullShaoziClauses();
    expect(clauses.length).toBe(6144);
  });

  it('all clauses should have traditional sourceVerification', async () => {
    const { loadFullShaoziClauses } = await import('../../src/engine/shaozi/shaozi_clauses_full');
    const clauses = loadFullShaoziClauses();
    const nonTraditional = clauses.filter(
      c => c.sourceVerification !== 'traditional'
    );
    expect(nonTraditional.length).toBe(0);
  });

  it('clause IDs should be 1-6144', async () => {
    const { loadFullShaoziClauses } = await import('../../src/engine/shaozi/shaozi_clauses_full');
    const clauses = loadFullShaoziClauses();
    expect(clauses[0].id).toBe(1);
    expect(clauses[clauses.length - 1].id).toBe(6144);
  });

  it('should export calculateShaozi function', async () => {
    const mod = await import('../../src/engine/shaozi/shaozi_engine');
    expect(typeof mod.calculateShaozi).toBe('function');
  });
});

// ═══════════════════════════════════════════
// 扩充：邵子排盘结果验证（5个算例，含人命数）
// ═══════════════════════════════════════════

describe('Shaozi Engine - 排盘结果与人命数验证', () => {
  const testCases = [
    { name: '甲子年午时', data: { yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅', dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午', birthHour: 12, birthMinute: 0, birthYear: 1984, lunarMonth: 1, lunarDay: 15 } },
    { name: '庚午年巳时', data: { yearGan: '庚', yearZhi: '午', monthGan: '甲', monthZhi: '申', dayGan: '壬', dayZhi: '辰', hourGan: '乙', hourZhi: '巳', birthHour: 10, birthMinute: 30, birthYear: 1990, lunarMonth: 6, lunarDay: 20 } },
    { name: '乙卯年酉时', data: { yearGan: '乙', yearZhi: '卯', monthGan: '丁', monthZhi: '亥', dayGan: '己', dayZhi: '未', hourGan: '癸', hourZhi: '酉', birthHour: 18, birthMinute: 0, birthYear: 1975, lunarMonth: 10, lunarDay: 18 } },
    { name: '戊辰年辰时', data: { yearGan: '戊', yearZhi: '辰', monthGan: '戊', monthZhi: '午', dayGan: '丙', dayZhi: '寅', hourGan: '壬', hourZhi: '辰', birthHour: 8, birthMinute: 0, birthYear: 1988, lunarMonth: 4, lunarDay: 29 } },
    { name: '壬申年寅时', data: { yearGan: '壬', yearZhi: '申', monthGan: '壬', monthZhi: '寅', dayGan: '庚', dayZhi: '午', hourGan: '戊', hourZhi: '寅', birthHour: 4, birthMinute: 0, birthYear: 1992, lunarMonth: 1, lunarDay: 10 } },
  ];

  for (const tc of testCases) {
    it(`[${tc.name}] calculateShaozi输出结构完整`, async () => {
      const { calculateShaozi } = await import('../../src/engine/shaozi/shaozi_engine');
      const result = calculateShaozi(tc.data);
      expect(result.factSum).toBeGreaterThan(0);
      expect(result.tianshuDishu).toBeDefined();
      expect(result.tianshuDishu.total).toBeGreaterThan(0);
      expect(result.xiantianMingGua).toBeDefined();
      expect(result.xiantianMingGua.upper).toBeTruthy();
      expect(result.xiantianMingGua.lower).toBeTruthy();
      expect(result.sanMingShu).toBeDefined();
      expect(typeof result.sanMingShu.renmingShu).toBe('number');
      expect(result.minuteBase).toBeGreaterThanOrEqual(0);
      expect(result.clauses.length).toBeGreaterThan(0);
    });
  }

  it('人命数(renmingShu)应为正整数', async () => {
    const { calculateShaozi } = await import('../../src/engine/shaozi/shaozi_engine');
    const result = calculateShaozi({
      yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉', hourGan: '丙', hourZhi: '午',
      birthHour: 12, birthMinute: 0, birthYear: 1984,
      lunarMonth: 1, lunarDay: 15,
    });
    expect(result.sanMingShu.renmingShu).toBeGreaterThan(0);
  });
});
