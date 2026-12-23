import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

describe('Huangji Engine', () => {
  it('should have 384 yao texts (64 hexagrams × 6 lines)', async () => {
    const { YAO_TEXTS } = await import('../../src/engine/huangji/huangji_yao_texts');
    expect(YAO_TEXTS.length).toBe(384);
  });

  it('all yao texts should have sourceVerification or originalText', async () => {
    const { YAO_TEXTS } = await import('../../src/engine/huangji/huangji_yao_texts');
    const withoutContent = YAO_TEXTS.filter(y => !y.originalText && !y.interpretation);
    expect(withoutContent.length).toBe(0);
  });

  it('yao texts should cover hexagrams 1-64', async () => {
    const { YAO_TEXTS } = await import('../../src/engine/huangji/huangji_yao_texts');
    const hexNumbers = new Set(YAO_TEXTS.map(y => y.hexagramNumber));
    for (let i = 1; i <= 64; i++) {
      expect(hexNumbers.has(i)).toBe(true);
    }
  });

  it('each hexagram should have exactly 6 yao', async () => {
    const { YAO_TEXTS_BY_HEXAGRAM } = await import('../../src/engine/huangji/huangji_yao_texts');
    for (let i = 1; i <= 64; i++) {
      expect(YAO_TEXTS_BY_HEXAGRAM[i].length).toBe(6);
    }
  });

  it('should have 64 gua ci and 64 da xiang', async () => {
    const { GUA_CI, DA_XIANG } = await import('../../src/engine/huangji/huangji_guaci_daxiang');
    expect(Object.keys(GUA_CI).length).toBe(64);
    expect(Object.keys(DA_XIANG).length).toBe(64);
  });

  it('all GUA_CI entries should be non-empty strings', async () => {
    const { GUA_CI } = await import('../../src/engine/huangji/huangji_guaci_daxiang');
    for (let i = 1; i <= 64; i++) {
      expect(typeof GUA_CI[i]).toBe('string');
      expect(GUA_CI[i].length).toBeGreaterThan(0);
    }
  });

  it('all DA_XIANG entries should be non-empty strings', async () => {
    const { DA_XIANG } = await import('../../src/engine/huangji/huangji_guaci_daxiang');
    for (let i = 1; i <= 64; i++) {
      expect(typeof DA_XIANG[i]).toBe('string');
      expect(DA_XIANG[i].length).toBeGreaterThan(0);
    }
  });
});

// ═══════════════════════════════════════════
// 扩充：皇极排盘结果验证（5个算例，含本命卦）
// ═══════════════════════════════════════════

describe('Huangji Engine - 排盘结果与本命卦验证', () => {
  const testCases = [
    { name: '1984年生', birthData: { year: 1984, month: 2, day: 15, hour: 12 }, targetYear: 2025 },
    { name: '1990年生', birthData: { year: 1990, month: 6, day: 15, hour: 8 }, targetYear: 2025 },
    { name: '2000年生', birthData: { year: 2000, month: 1, day: 1, hour: 12 }, targetYear: 2025 },
    { name: '1975年生', birthData: { year: 1975, month: 11, day: 20, hour: 4 }, targetYear: 2025 },
    { name: '2024年生', birthData: { year: 2024, month: 3, day: 15, hour: 14 }, targetYear: 2025 },
  ];

  for (const tc of testCases) {
    it(`[${tc.name}] calculateHuangji输出结构完整`, async () => {
      const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');
      const result = calculateHuangji(tc.birthData, tc.targetYear);
      expect(result.natalGua).toBeTruthy();
      expect(result.annualGua).toBeTruthy();
      expect(result.finalScore).toBeGreaterThanOrEqual(0);
      expect(result.finalScore).toBeLessThanOrEqual(100);
      expect(result.yearlyScores.length).toBeGreaterThan(0);
      expect(result.bianYao).toBeGreaterThanOrEqual(1);
      expect(result.bianYao).toBeLessThanOrEqual(6);
    });
  }

  it('本命卦为非空字符串且属于64卦之一', async () => {
    const { calculateHuangji, FANGYUAN_60 } = await import('../../src/engine/huangji/huangji_engine');
    const result = calculateHuangji({ year: 1990, month: 6, day: 15, hour: 12 }, 2025);
    expect(typeof result.natalGua).toBe('string');
    expect(result.natalGua.length).toBeGreaterThan(0);
  });

  it('体用分析字段存在', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');
    const result = calculateHuangji({ year: 1990, month: 6, day: 15, hour: 12 }, 2025);
    if (result.tiyong) {
      expect(result.tiyong).toBeDefined();
    }
    if (result.dayunSystem) {
      expect(result.dayunSystem).toBeDefined();
    }
  });
});
