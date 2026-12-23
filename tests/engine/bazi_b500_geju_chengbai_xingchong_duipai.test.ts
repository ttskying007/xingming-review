/**
 * B500 永久测试：analyzeGejuChengBai 其余五格「遇刑冲破害」维度补全
 *
 * 权威基准（docs/gj/txt/qianli_minggao.txt L1519「八格之破坏」）：
 *   正官为格…（二）遇刑冲破害
 *   偏正财为格…（二）遇刑冲破害
 *   偏正印为格…（三）遇刑冲破害
 *   食神为格…（三）遇刑冲破害
 *   七杀为格（一）遇刑冲破害
 *   伤官为格…（四）遇刑冲破害
 *
 * 背景：B492/B493 已在 bazi_patterns.ts（detectBaziPatterns 路径）为八格全覆盖刑冲；
 * 但 bazi_scoring.ts 的 analyzeGejuChengBai（真诠侧评分/综合报告路径）原先仅正官格
 * 有 monthChong 维度，两路口径分裂。本批次补齐其余六格，与单源对齐。
 *
 * 口径复用既有 B217/B220 机制：
 *   monthChong = 年支或日支与月支相冲（紧贴）；
 *   heJie      = monthChong 且年/日支与月支紧贴六合（会合解冲）。
 */
import { describe, it, expect } from 'vitest';
import { analyzeGejuChengBai } from '../../src/engine/bazi/bazi_scoring';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

const mk = (year: string, month: string, day: string, hour: string): BaziChart => ({
  year: { gan: year[0], zhi: year[1], ganzhi: year, elementGan: '', elementZhi: '', nayin: '' },
  month: { gan: month[0], zhi: month[1], ganzhi: month, elementGan: '', elementZhi: '', nayin: '' },
  day: { gan: day[0], zhi: day[1], ganzhi: day, elementGan: '', elementZhi: '', nayin: '' },
  hour: { gan: hour[0], zhi: hour[1], ganzhi: hour, elementGan: '', elementZhi: '', nayin: '' },
  luckDirection: '顺', luckStartAge: 4, majorLucks: [],
} as BaziChart);

// 卯酉冲：月支酉被年支卯紧贴相冲
const chong = mk('甲卯', '癸酉', '甲子', '甲子');
// 卯冲酉 + 辰酉合：年卯冲月酉、日辰合月酉 → 会合解冲
const chongHe = mk('甲卯', '癸酉', '甲辰', '甲子');
// 无冲：年子、月酉、日子、时子（子酉非冲）
const noChong = mk('甲子', '癸酉', '甲子', '甲子');

const FIVE_GEJU = ['正财格', '偏财格', '正印格', '偏印格', '食神格', '七杀格', '伤官格'];

describe('B500: analyzeGejuChengBai 其余格「遇刑冲破害」维度', () => {
  it('正财格/偏财格：提纲被冲 → baiFactors 含「提纲刑冲」', () => {
    for (const g of ['正财格', '偏财格']) {
      const r = analyzeGejuChengBai(chong, g);
      expect(r.baiFactors, `${g} 败因=[${r.baiFactors}]`).toContain('提纲刑冲');
      expect(r.verdict).not.toBe('成');
      expect(r.readings.join('')).toContain('千里命稿');
    }
  });

  it('正印格/偏印格：提纲被冲 → baiFactors 含「提纲刑冲」', () => {
    for (const g of ['正印格', '偏印格']) {
      const r = analyzeGejuChengBai(chong, g);
      expect(r.baiFactors, `${g} 败因=[${r.baiFactors}]`).toContain('提纲刑冲');
    }
  });

  it('食神格/七杀格/伤官格：提纲被冲 → baiFactors 含「提纲刑冲」', () => {
    for (const g of ['食神格', '七杀格', '伤官格']) {
      const r = analyzeGejuChengBai(chong, g);
      expect(r.baiFactors, `${g} 败因=[${r.baiFactors}]`).toContain('提纲刑冲');
    }
  });

  it('会合解冲：年卯冲月酉 + 日辰合月酉 → jiuyingFactors 含「会合解冲」', () => {
    for (const g of FIVE_GEJU) {
      const r = analyzeGejuChengBai(chongHe, g);
      expect(r.baiFactors, `${g} 败因=[${r.baiFactors}]`).toContain('提纲刑冲');
      expect(r.jiuyingFactors, `${g} 救应=[${r.jiuyingFactors}]`).toContain('会合解冲');
    }
  });

  it('无冲：提纲未受刑冲 → 不含「提纲刑冲」', () => {
    for (const g of FIVE_GEJU) {
      const r = analyzeGejuChengBai(noChong, g);
      expect(r.baiFactors, `${g} 败因=[${r.baiFactors}]`).not.toContain('提纲刑冲');
    }
  });

  it('正官格回归：既有「官逢刑冲」口径不变', () => {
    const r = analyzeGejuChengBai(chong, '正官格');
    expect(r.baiFactors).toContain('官逢刑冲');
    const r2 = analyzeGejuChengBai(chongHe, '正官格');
    expect(r2.baiFactors).toContain('官逢刑冲');
    expect(r2.jiuyingFactors).toContain('会合解冲');
  });
});