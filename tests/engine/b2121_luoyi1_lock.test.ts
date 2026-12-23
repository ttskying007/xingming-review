/**
 * B2121 锁：络绎赋批一（六亲结构 6 判据）
 * 判据：后煞克年/前煞克后/马入妻宫/禄入妻宫/印临子位/枭居祖位；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLuoyi1 } from '../../src/engine/bazi/bazi_luoyi_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2121 络绎赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('后煞尅年父母早丧');
    expect(corpus).toContain('前煞尅后子息必');
    expect(corpus).toContain('马入妻宫必得能家之妇');
    expect(corpus).toContain('禄入妻宫食妻之禄');
    expect(corpus).toContain('印临子位受子之荣');
    expect(corpus).toContain('枭居祖位破祖之基');
  });
  it('0.2 台账 B2121 条目已登记', () => {
    expect(ledger).toContain('B2121（六百七十六');
  });
  it('1.1 后煞克年+前煞克后（正例）', () => {
    const r1 = assessLuoyi1([{ gan: '乙', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '戌' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['后煞克年']);
    const r2 = assessLuoyi1([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '甲', zhi: '辰' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['前煞克后']);
  });
  it('1.2 马入妻宫+禄入妻宫+印临子位（正例）', () => {
    const r3 = assessLuoyi1([{ gan: '戊', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '辛', zhi: '酉' }], '丙');
    expect(r3.hits.map((h) => h.rank)).toEqual(['马入妻宫']);
    const r4 = assessLuoyi1([{ gan: '甲', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '戌' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['禄入妻宫']);
    const r5 = assessLuoyi1([{ gan: '庚', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '子' }], '甲');
    expect(r5.hits.map((h) => h.rank)).toEqual(['印临子位']);
  });
  it('1.3 枭居祖位（正例）+反例', () => {
    const r6 = assessLuoyi1([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '午' }, { gan: '甲', zhi: '戌' }], '甲');
    expect(r6.hits.map((h) => h.rank)).toEqual(['枭居祖位']);
    const r0 = assessLuoyi1([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.4 summary+接线', () => {
    const r = assessLuoyi1([{ gan: '乙', zhi: '亥' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '戌' }], '甲');
    expect(r.summary).toContain('络绎赋批一');
    expect(reportSrc).toContain('assessLuoyi1');
    expect(reportSrc).toContain('B2121 络绎赋批一');
  });
});
