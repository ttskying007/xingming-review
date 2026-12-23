import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

const BEIJING_LNG = 116.4;
const BEIJING_LAT = 39.9;
const TZ = 'Asia/Shanghai';

describe('三大神数计算公式输出增强 (Task #328)', () => {
  const date = '1991-07-19 14:00:00';

  it('铁板引擎: yearlyClauses 包含 calculationSteps', async () => {
    const { calculateBazi } = await import('../../src/engine/bazi/bazi_engine');
    const { calculateTieban } = await import('../../src/engine/tieban/tieban_engine');

    const bazi = calculateBazi(date, BEIJING_LNG, BEIJING_LAT, TZ, '女', false);
    const result = calculateTieban({
      yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
      monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
      dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
      hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
      gender: 'female',
      birthYear: 1991,
    });

    expect(result.yearlyClauses).toBeDefined();
    expect(result.yearlyClauses!.length).toBeGreaterThan(0);
    const first = result.yearlyClauses![0];
    console.log('[铁板] calculationSteps:', first.calculationSteps);
    expect(first.calculationSteps).toBeDefined();
    expect(first.calculationSteps!.length).toBeGreaterThanOrEqual(3);
    expect(first.calculationSteps!.some(s => s.includes('太玄数基数'))).toBe(true);
    expect(first.calculationSteps!.some(s => s.includes('流年干支'))).toBe(true);
    expect(first.calculationSteps!.some(s => s.includes('目标ID'))).toBe(true);
  });

  it('邵子引擎: yearlyClauses 包含 derivationProcess', async () => {
    const { calculateBazi } = await import('../../src/engine/bazi/bazi_engine');
    const { calculateShaozi } = await import('../../src/engine/shaozi/shaozi_engine');

    const bazi = calculateBazi(date, BEIJING_LNG, BEIJING_LAT, TZ, '女', false);
    const result = calculateShaozi({
      yearGan: bazi.year.gan, yearZhi: bazi.year.zhi,
      monthGan: bazi.month.gan, monthZhi: bazi.month.zhi,
      dayGan: bazi.day.gan, dayZhi: bazi.day.zhi,
      hourGan: bazi.hour.gan, hourZhi: bazi.hour.zhi,
      birthHour: 14,
      birthMinute: 0,
      birthYear: 1991,
      gender: 'female',
    });

    expect(result.yearlyClauses).toBeDefined();
    expect(result.yearlyClauses!.length).toBeGreaterThan(0);
    const first = result.yearlyClauses![0];
    console.log('[邵子] derivationProcess:', first.derivationProcess);
    expect(first.derivationProcess).toBeDefined();
    expect(first.derivationProcess!.length).toBeGreaterThanOrEqual(3);
    expect(first.derivationProcess!.some(s => s.includes('shaoziBase'))).toBe(true);
  });

  it('皇极引擎: yearlyScores 包含 hexagramDerivation', async () => {
    const { calculateHuangji } = await import('../../src/engine/huangji/huangji_engine');

    const result = calculateHuangji(
      { year: 1991, month: 7, day: 19, hour: 14, gender: 'female' },
      2026,
    );

    expect(result.yearlyScores).toBeDefined();
    expect(result.yearlyScores.length).toBeGreaterThan(0);
    const first = result.yearlyScores[0];
    console.log('[皇极] hexagramDerivation:', first.hexagramDerivation);
    expect(first.hexagramDerivation).toBeDefined();
    expect(first.hexagramDerivation!.length).toBeGreaterThanOrEqual(3);
    expect(first.hexagramDerivation!.some(s => s.includes('值年卦'))).toBe(true);
    expect(first.hexagramDerivation!.some(s => s.includes('变爻位'))).toBe(true);
    expect(first.hexagramDerivation!.some(s => s.includes('变卦'))).toBe(true);
  });
});
