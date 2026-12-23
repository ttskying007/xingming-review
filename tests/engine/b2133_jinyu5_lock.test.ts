/**
 * B2133 锁：金玉赋批五·收官（5 判据）
 * 判据：壬临午位/癸坐巳宫/丙临申位/庚坐燕寅/婚媾自刑；引语逐字+正反例+接线+收官声明。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinyu5 } from '../../src/engine/bazi/bazi_jinyu_5.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2133 金玉赋批五·收官锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('有夀壬临午位');
    expect(corpus).toContain('癸坐巳宫');
    expect(corpus).toContain('丙临申位');
    expect(corpus).toContain('庚坐燕寅');
    expect(corpus).toContain('男婚媾自刑必娶无夀之妻');
    expect(corpus).toContain('莫非命也要当顺之而已');
  });
  it('0.2 台账 B2133 条目+收官声明已登记', () => {
    expect(ledger).toContain('B2133（六百八十八');
    expect(ledger).toContain('金玉赋全篇至此收官');
  });
  it('1.1 壬临午位+癸坐巳宫（正例）', () => {
    const r1 = assessJinyu5([{ gan: '丙', zhi: '子' }, { gan: '庚', zhi: '寅' }, { gan: '壬', zhi: '午' }, { gan: '戊', zhi: '申' }], '壬');
    expect(r1.hits.map((h) => h.rank)).toEqual(['壬临午位']);
    const r2 = assessJinyu5([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '癸', zhi: '巳' }, { gan: '丁', zhi: '未' }], '癸');
    expect(r2.hits.map((h) => h.rank)).toEqual(['癸坐巳宫']);
  });
  it('1.2 丙临申位+庚坐燕寅+婚媾自刑（正例）', () => {
    const r3 = assessJinyu5([{ gan: '壬', zhi: '辰' }, { gan: '庚', zhi: '子' }, { gan: '丙', zhi: '申' }, { gan: '戊', zhi: '戌' }], '丙');
    expect(r3.hits.map((h) => h.rank)).toEqual(['丙临申位']);
    const r4 = assessJinyu5([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '寅' }, { gan: '壬', zhi: '午' }], '庚');
    expect(r4.hits.map((h) => h.rank)).toEqual(['庚坐燕寅']);
    const r5 = assessJinyu5([{ gan: '乙', zhi: '亥' }, { gan: '戊', zhi: '辰' }, { gan: '丁', zhi: '亥' }, { gan: '庚', zhi: '午' }], '丁');
    expect(r5.hits.map((h) => h.rank)).toEqual(['婚媾自刑']);
  });
  it('1.3 反例+summary', () => {
    const r0 = assessJinyu5([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '卯' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r = assessJinyu5([{ gan: '丙', zhi: '子' }, { gan: '庚', zhi: '寅' }, { gan: '壬', zhi: '午' }, { gan: '戊', zhi: '申' }], '壬');
    expect(r.summary).toContain('收官');
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessJinyu5');
    expect(reportSrc).toContain('B2133 金玉赋批五·收官');
  });
});
