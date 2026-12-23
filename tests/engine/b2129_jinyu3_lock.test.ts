/**
 * B2129 锁：金玉赋批三（6 判据）
 * 判据：食神贪食/枭神兴/刑冲妻妾位/暗合财星/支下伏财/寅申巳亥互依倚；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinyu3 } from '../../src/engine/bazi/bazi_jinyu_3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2129 金玉赋批三锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('食神多而好贪饮食');
    expect(corpus).toContain('枭神兴早年夭折');
    expect(corpus).toContain('定是刑冲妻妾位');
    expect(corpus).toContain('暗合财星妻妾众');
    expect(corpus).toContain('支下伏财偏房宠妾');
    expect(corpus).toContain('寅申巳亥互依倚不迁徙必出他乡');
  });
  it('0.2 台账 B2129 条目已登记', () => {
    expect(ledger).toContain('B2129（六百八十四');
  });
  it('1.1 食神贪食+枭神兴+刑冲妻妾位（正例）', () => {
    const r1 = assessJinyu3([{ gan: '丙', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['食神贪食']);
    const r2 = assessJinyu3([{ gan: '庚', zhi: '辰' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' }, { gan: '己', zhi: '卯' }], '壬');
    expect(r2.hits.map((h) => h.rank)).toEqual(['枭神兴']);
    const r3 = assessJinyu3([{ gan: '庚', zhi: '戌' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['刑冲妻妾位']);
  });
  it('1.2 暗合财星+支下伏财+寅申巳亥互依倚（正例）', () => {
    const r4 = assessJinyu3([{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '丑' }, { gan: '戊', zhi: '寅' }, { gan: '辛', zhi: '丑' }], '戊');
    expect(r4.hits.map((h) => h.rank)).toEqual(['暗合财星']);
    const r5 = assessJinyu3([{ gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '卯' }, { gan: '癸', zhi: '未' }], '庚');
    expect(r5.hits.map((h) => h.rank)).toEqual(['支下伏财']);
    const r6 = assessJinyu3([{ gan: '辛', zhi: '丑' }, { gan: '己', zhi: '寅' }, { gan: '丙', zhi: '戌' }, { gan: '壬', zhi: '申' }], '丙');
    expect(r6.hits.map((h) => h.rank)).toEqual(['寅申巳亥互依倚']);
  });
  it('1.3 反例+summary', () => {
    const r0 = assessJinyu3([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r = assessJinyu3([{ gan: '丙', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r.summary).toContain('金玉赋批三');
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessJinyu3');
    expect(reportSrc).toContain('B2129 金玉赋批三');
  });
});
