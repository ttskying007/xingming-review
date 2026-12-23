/**
 * B2111 锁：金鼎神秘赋批二十一（子嗣段 6 判据）
 * 判据：金居离位/火临坎戸/时生日干/官煞逢财/日时衰絶/时犯空亡；引语逐字校验+正反例。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding21 } from '../../src/engine/bazi/bazi_jinding_21.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2111 金鼎神秘赋批二十一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('又有子多荣贵');
    expect(corpus).toContain('金居离位逢炎火儿孙满前');
    expect(corpus).toContain('火临坎戸遇顺下后代克昌');
    expect(corpus).toContain('时日生逢无尅制子孙多荣');
    expect(corpus).toContain('官煞重逢见财生嗣继必贵');
    expect(corpus).toContain('日临衰墓死败男女须伤');
    expect(corpus).toContain('时犯空亡有尅儿孙必少');
  });
  it('0.2 台账 B2111 条目已登记', () => {
    expect(ledger).toContain('B2111（六百六十六');
  });
  it('1.1 金居离位+火临坎戸（正例）', () => {
    const r1 = assessJinding21([{ gan: '庚', zhi: '午' }, { gan: '丁', zhi: '巳' }, { gan: '甲', zhi: '申' }, { gan: '己', zhi: '酉' }], '庚');
    expect(r1.hits.find((h) => h.rank === '金居离位')).toBeDefined();
    const r2 = assessJinding21([{ gan: '丙', zhi: '子' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '卯' }], '丙');
    expect(r2.hits.find((h) => h.rank === '火临坎戸')).toBeDefined();
  });
  it('1.2 时生日干+官煞逢财（正例+反例）', () => {
    const r3 = assessJinding21([{ gan: '甲', zhi: '辰' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '丙', zhi: '子' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['时生日干']);
    const r4 = assessJinding21([{ gan: '庚', zhi: '午' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['官煞逢财']);
  });
  it('1.3 日时衰絶+时犯空亡（正例）', () => {
    const r5 = assessJinding21([{ gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '壬', zhi: '申' }], '甲');
    expect(r5.hits.map((h) => h.rank)).toEqual(['日时衰絶']);
    const r6 = assessJinding21([{ gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '午' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '戌' }], '甲');
    expect(r6.hits.map((h) => h.rank)).toEqual(['时犯空亡']);
  });
  it('1.4 全不触发反例', () => {
    const r0 = assessJinding21([{ gan: '庚', zhi: '酉' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '申' }, { gan: '己', zhi: '酉' }], '庚');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.5 summary 措辞+接线', () => {
    const r = assessJinding21([{ gan: '庚', zhi: '午' }, { gan: '丁', zhi: '巳' }, { gan: '甲', zhi: '申' }, { gan: '己', zhi: '酉' }], '庚');
    expect(r.summary).toContain('金鼎神秘赋批二十一');
    expect(reportSrc).toContain('assessJinding21');
    expect(reportSrc).toContain('B2111 金鼎神秘赋批二十一');
  });
});
