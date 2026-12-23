/**
 * B2113 锁：金鼎神秘赋批二十二（女命段 7 判据）
 * 判据：木蛇婚阻/金鸡失夫/土夫寅卯/木婚离宫/孤鸾八专/日时有合/阴干合多；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding22 } from '../../src/engine/bazi/bazi_jinding_22.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2113 金鼎神秘赋批二十二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('至论女命最怕刑夫');
    expect(corpus).toContain('日生木蛇难成婚配之期');
    expect(corpus).toContain('已用金鸡定是失夫之妇');
    expect(corpus).toContain('土为夫婿寅卯多寡');
    expect(corpus).toContain('木作婚期离宫须害');
    expect(corpus).toContain('再犯孤鸾尤甚更遇八专');
    expect(corpus).toContain('日时有合有夫不离私情');
    expect(corpus).toContain('隂遇阳干合多不娼即妓');
  });
  it('0.2 台账 B2113 条目已登记', () => {
    expect(ledger).toContain('B2113（六百六十八');
  });
  it('1.1 木蛇+金鸡+土夫寅卯（正例）', () => {
    const r1 = assessJinding22([{ gan: '乙', zhi: '巳' }, { gan: '己', zhi: '卯' }, { gan: '乙', zhi: '巳' }, { gan: '己', zhi: '卯' }], '乙');
    expect(r1.hits.map((h) => h.rank).sort()).toEqual(['孤鸾八专', '木婚离宫', '木蛇婚阻']);
    const r2 = assessJinding22([{ gan: '辛', zhi: '酉' }, { gan: '丁', zhi: '酉' }, { gan: '辛', zhi: '酉' }, { gan: '丁', zhi: '酉' }], '辛');
    expect(r2.hits.map((h) => h.rank)).toEqual(['金鸡失夫']);
    const r3 = assessJinding22([{ gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '卯' }], '戊');
    expect(r3.hits.map((h) => h.rank)).toEqual(['土夫寅卯']);
  });
  it('1.2 木婚离宫+孤鸾八专+日时有合（正例）', () => {
    const r4 = assessJinding22([{ gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '午' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['木婚离宫']);
    const r5 = assessJinding22([{ gan: '丙', zhi: '午' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '午' }], '丙');
    expect(r5.hits.map((h) => h.rank)).toEqual(['孤鸾八专']);
    const r6 = assessJinding22([{ gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '辰' }, { gan: '己', zhi: '巳' }], '甲');
    expect(r6.hits.map((h) => h.rank)).toEqual(['日时有合']);
  });
  it('1.3 阴干合多（⑥共振合法）+全不触发反例', () => {
    const r7 = assessJinding22([{ gan: '丁', zhi: '卯' }, { gan: '壬', zhi: '子' }, { gan: '丁', zhi: '卯' }, { gan: '壬', zhi: '子' }], '丁');
    expect(r7.hits.map((h) => h.rank).sort()).toEqual(['日时有合', '阴干合多']);
    const r0 = assessJinding22([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '寅' }, { gan: '甲', zhi: '辰' }], '壬');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.4 summary 女命域标注+接线', () => {
    const r = assessJinding22([{ gan: '辛', zhi: '酉' }, { gan: '丁', zhi: '酉' }, { gan: '辛', zhi: '酉' }, { gan: '丁', zhi: '酉' }], '辛');
    expect(r.summary).toContain('女命域');
    expect(r.summary).toContain('金鼎神秘赋批二十二');
    expect(reportSrc).toContain('assessJinding22');
    expect(reportSrc).toContain('B2113 金鼎神秘赋批二十二');
  });
});
