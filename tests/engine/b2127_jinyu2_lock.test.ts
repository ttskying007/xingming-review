/**
 * B2127 锁：金玉赋批二（6 判据）
 * 判据：辛逢乙木/丙逢辛金/食神得地/羊刃夺财/印绶被伤/财星入墓；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinyu2 } from '../../src/engine/bazi/bazi_jinyu_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2127 金玉赋批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('辛逢乙木于南墓虽富而不仁');
    expect(corpus).toContain('丙逢辛金于北镇纵贫而有徳');
    expect(corpus).toContain('阳日食神得地无冲损则暗合官星');
    expect(corpus).toContain('羊刃善夺财化鬼');
    expect(corpus).toContain('印绶被伤失祖业抛离故里');
    expect(corpus).toContain('财星入墓必定刑妻');
  });
  it('0.2 台账 B2127 条目已登记', () => {
    expect(ledger).toContain('B2127（六百八十二');
  });
  it('1.1 辛逢乙木+丙逢辛金+食神得地（正例）', () => {
    const r1 = assessJinyu2([{ gan: '乙', zhi: '巳' }, { gan: '丁', zhi: '巳' }, { gan: '辛', zhi: '巳' }, { gan: '壬', zhi: '午' }], '辛');
    expect(r1.hits.map((h) => h.rank)).toEqual(['辛逢乙木']);
    const r2 = assessJinyu2([{ gan: '辛', zhi: '巳' }, { gan: '癸', zhi: '巳' }, { gan: '丙', zhi: '子' }, { gan: '辛', zhi: '卯' }], '丙');
    expect(r2.hits.map((h) => h.rank)).toEqual(['丙逢辛金']);
    const r3 = assessJinyu2([{ gan: '丙', zhi: '午' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '申' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['食神得地']);
  });
  it('1.2 羊刃夺财+印绶被伤+财星入墓（正例）', () => {
    const r4 = assessJinyu2([{ gan: '戊', zhi: '寅' }, { gan: '丁', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['羊刃夺财']);
    const r5 = assessJinyu2([{ gan: '丙', zhi: '午' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '申' }], '壬');
    expect(r5.hits.map((h) => h.rank)).toEqual(['印绶被伤']);
    const r6 = assessJinyu2([{ gan: '丙', zhi: '午' }, { gan: '甲', zhi: '寅' }, { gan: '癸', zhi: '卯' }, { gan: '壬', zhi: '戌' }], '癸');
    expect(r6.hits.map((h) => h.rank)).toEqual(['财星入墓']);
  });
  it('1.3 反例+summary', () => {
    const r0 = assessJinyu2([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '寅' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '子' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r = assessJinyu2([{ gan: '乙', zhi: '巳' }, { gan: '丁', zhi: '巳' }, { gan: '辛', zhi: '巳' }, { gan: '壬', zhi: '午' }], '辛');
    expect(r.summary).toContain('金玉赋批二');
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessJinyu2');
    expect(reportSrc).toContain('B2127 金玉赋批二');
  });
});
