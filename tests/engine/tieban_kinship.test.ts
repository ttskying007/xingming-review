import { describe, it, expect, vi } from 'vitest';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine.ts';

vi.setConfig({ testTimeout: 30000 });

/** 构建最小 BaziChart mock（仅含六亲推断所需字段） */
function buildMockBazi(pillars: {
  yearGan: string; yearZhi: string;
  monthGan: string; monthZhi: string;
  dayGan: string; dayZhi: string;
  hourGan: string; hourZhi: string;
}): BaziChart {
  const makePillar = (gan: string, zhi: string) => ({
    gan,
    zhi,
    ganzhi: gan + zhi,
    elementGan: gan,
    elementZhi: zhi,
    nayin: '',
    shensha: [],
  });
  return {
    year: makePillar(pillars.yearGan, pillars.yearZhi),
    month: makePillar(pillars.monthGan, pillars.monthZhi),
    day: makePillar(pillars.dayGan, pillars.dayZhi),
    hour: makePillar(pillars.hourGan, pillars.hourZhi),
    luckDirection: '顺',
    luckStartAge: 5,
  } as unknown as BaziChart;
}

// ═══════════════════════════════════════════
//  父亲属相推断
// ═══════════════════════════════════════════

describe('铁板六亲推断 - 父亲属相', () => {
  it('给定年干甲年支子，父亲属相推断应返回非空排序列表', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');
    const bazi = buildMockBazi({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
    });
    const result = analyzeKinship(bazi, 0);
    expect(result.father).toBeDefined();
    expect(result.father.zodiac.ranked.length).toBeGreaterThan(0);
    expect(result.father.zodiac.ranked[0].zodiac).toBeTruthy();
    expect(result.father.zodiac.ranked[0].confidence).toBeGreaterThan(0);
  });

  it('父亲推断应返回有意义的排序列表', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');
    const bazi = buildMockBazi({
      yearGan: '庚', yearZhi: '午',
      monthGan: '甲', monthZhi: '申',
      dayGan: '壬', dayZhi: '辰',
      hourGan: '乙', hourZhi: '巳',
    });
    const result = analyzeKinship(bazi, 0);
    // 验证排名列表非空且置信度递减
    const ranked = result.father.zodiac.ranked;
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked[0].confidence).toBeGreaterThanOrEqual(ranked[ranked.length - 1].confidence);
  });
});

// ═══════════════════════════════════════════
//  母亲属相推断
// ═══════════════════════════════════════════

describe('铁板六亲推断 - 母亲属相', () => {
  it('母亲宫位使用yearZhi（非monthZhi）', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');
    const bazi = buildMockBazi({
      yearGan: '乙', yearZhi: '卯',
      monthGan: '丁', monthZhi: '亥',
      dayGan: '己', dayZhi: '未',
      hourGan: '癸', hourZhi: '酉',
    });
    const result = analyzeKinship(bazi, 0);
    // 母亲用年支卯 → 对应兔，基础分25 → 兔应出现在排名前列
    const topZodiacs = result.mother.zodiac.ranked.slice(0, 3).map(r => r.zodiac);
    expect(topZodiacs).toContain('兔');
  });

  it('母亲推断应返回完整的zodiac.ranked数组', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');
    const bazi = buildMockBazi({
      yearGan: '戊', yearZhi: '辰',
      monthGan: '戊', monthZhi: '午',
      dayGan: '丙', dayZhi: '寅',
      hourGan: '壬', hourZhi: '辰',
    });
    const result = analyzeKinship(bazi, 0);
    expect(result.mother.zodiac.ranked.length).toBeGreaterThanOrEqual(3);
    // 各置信度应在合理范围
    for (const r of result.mother.zodiac.ranked) {
      expect(r.confidence).toBeGreaterThanOrEqual(0);
      expect(r.confidence).toBeLessThanOrEqual(1);
    }
  });
});

// ═══════════════════════════════════════════
//  配偶推断
// ═══════════════════════════════════════════

describe('铁板六亲推断 - 配偶属相', () => {
  it('配偶宫位使用日支，推断结果非空', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');
    const bazi = buildMockBazi({
      yearGan: '壬', yearZhi: '申',
      monthGan: '壬', monthZhi: '寅',
      dayGan: '庚', dayZhi: '午',
      hourGan: '戊', hourZhi: '寅',
    });
    const result = analyzeKinship(bazi, 0);
    expect(result.spouse).toBeDefined();
    expect(result.spouse.zodiac.ranked.length).toBeGreaterThan(0);
    // 验证排名结果置信度合理
    for (const r of result.spouse.zodiac.ranked) {
      expect(r.confidence).toBeGreaterThanOrEqual(0);
      expect(r.confidence).toBeLessThanOrEqual(1);
    }
  });
});

// ═══════════════════════════════════════════
//  子女推断
// ═══════════════════════════════════════════

describe('铁板六亲推断 - 子女属相', () => {
  it('子女宫位使用时支，推断结果非空', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');
    const bazi = buildMockBazi({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
    });
    const result = analyzeKinship(bazi, 0);
    expect(result.children).toBeDefined();
    expect(result.children.zodiac.ranked.length).toBeGreaterThan(0);
    // 验证置信度合理范围
    for (const r of result.children.zodiac.ranked) {
      expect(r.confidence).toBeGreaterThanOrEqual(0);
      expect(r.confidence).toBeLessThanOrEqual(1);
    }
  });
});

// ═══════════════════════════════════════════
//  兄弟推断
// ═══════════════════════════════════════════

describe('铁板六亲推断 - 兄弟属相', () => {
  it('兄弟宫位使用月支，推断结果非空', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');
    const bazi = buildMockBazi({
      yearGan: '庚', yearZhi: '午',
      monthGan: '甲', monthZhi: '申',
      dayGan: '壬', dayZhi: '辰',
      hourGan: '乙', hourZhi: '巳',
    });
    const result = analyzeKinship(bazi, 0);
    expect(result.sibling).toBeDefined();
    expect(result.sibling.zodiac.ranked.length).toBeGreaterThan(0);
    // 验证排名结果置信度合理
    for (const r of result.sibling.zodiac.ranked) {
      expect(r.confidence).toBeGreaterThanOrEqual(0);
      expect(r.confidence).toBeLessThanOrEqual(1);
    }
  });
});

// ═══════════════════════════════════════════
//  inferZodiac 母亲宫位验证（yearZhi vs monthZhi）
// ═══════════════════════════════════════════

describe('inferZodiac 母亲宫位验证', () => {
  it('母亲推断基于yearZhi而非monthZhi：年支与月支不同时结果应体现年支特征', async () => {
    const { analyzeKinship } = await import('../../src/engine/tieban/tieban_kinship_engine');

    // 年支=子(鼠)，月支=巳(蛇)，二者不同
    const bazi = buildMockBazi({
      yearGan: '甲', yearZhi: '子',
      monthGan: '己', monthZhi: '巳',
      dayGan: '丙', dayZhi: '午',
      hourGan: '庚', hourZhi: '寅',
    });
    const result = analyzeKinship(bazi, 0);

    // 如果母亲用的是yearZhi(子)，则鼠应有较高基础分
    // 如果用了monthZhi(巳)，则蛇会有较高基础分
    const motherRanked = result.mother.zodiac.ranked;
    const mouseIdx = motherRanked.findIndex(r => r.zodiac === '鼠');
    const snakeIdx = motherRanked.findIndex(r => r.zodiac === '蛇');

    // 鼠（年支对应）应排在蛇（月支对应）之前
    expect(mouseIdx).toBeGreaterThanOrEqual(0);
    expect(mouseIdx).toBeLessThan(snakeIdx);
  });
});
