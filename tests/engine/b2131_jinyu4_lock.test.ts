/**
 * B2131 锁：金玉赋批四（4 判据）
 * 判据：食神劫财/伤官伤尽/官杀落空/刑害嗣宫；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinyu4 } from '../../src/engine/bazi/bazi_jinyu_4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2131 金玉赋批四锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('食神旺处刼财多生来贫夭');
    expect(corpus).toContain('伤官伤尽或见官星则防有十八格');
    expect(corpus).toContain('官星七煞或落空亡在九流任虚闲之职');
    expect(corpus).toContain('刑害嗣宫男女罕得');
  });
  it('0.2 台账 B2131 条目已登记', () => {
    expect(ledger).toContain('B2131（六百八十六');
  });
  it('1.1 食神劫财+伤官伤尽（正例）', () => {
    const r1 = assessJinyu4([{ gan: '乙', zhi: '巳' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '子' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['食神劫财']);
    const r2 = assessJinyu4([{ gan: '丁', zhi: '丑' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '子' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['伤官伤尽']);
  });
  it('1.2 官杀落空+刑害嗣宫（正例）', () => {
    const r3 = assessJinyu4([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '午' }, { gan: '甲', zhi: '申' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['官杀落空']);
    const r4 = assessJinyu4([{ gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '午' }, { gan: '丁', zhi: '未' }], '壬');
    expect(r4.hits.map((h) => h.rank)).toEqual(['刑害嗣宫']);
  });
  it('1.3 反例+summary', () => {
    const r0 = assessJinyu4([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '卯' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r = assessJinyu4([{ gan: '乙', zhi: '巳' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '子' }], '甲');
    expect(r.summary).toContain('金玉赋批四');
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessJinyu4');
    expect(reportSrc).toContain('B2131 金玉赋批四');
  });
});
