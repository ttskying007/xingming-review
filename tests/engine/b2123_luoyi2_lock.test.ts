/**
 * B2123 锁：络绎赋批二（7 判据）
 * 判据：财官印链/伤财煞链/煞官混逢/财禄坐马/马落空亡/一气为根/两干不杂；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLuoyi2 } from '../../src/engine/bazi/bazi_luoyi_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2123 络绎赋批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('财生官官生印印生身富贵双全');
    expect(corpus).toContain('伤党财财党煞煞尅身防穷两逼');
    expect(corpus).toContain('煞官混逢乃技艺之流');
    expect(corpus).toContain('财禄坐马为经商之客');
    expect(corpus).toContain('马落空亡迁居漂泊');
    expect(corpus).toContain('一气为根秀出羣英之表');
    expect(corpus).toContain('两干不杂名出众彦之先');
  });
  it('0.2 台账 B2123 条目已登记', () => {
    expect(ledger).toContain('B2123（六百七十八');
  });
  it('1.1 财官印全链+伤财煞链（正例）', () => {
    const r1 = assessLuoyi2([{ gan: '戊', zhi: '午' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '申' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['财官印全链']);
    const r2 = assessLuoyi2([{ gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['伤财煞链']);
  });
  it('1.2 煞官混逢+财禄坐马+马落空亡（正例）', () => {
    const r3 = assessLuoyi2([{ gan: '庚', zhi: '午' }, { gan: '辛', zhi: '未' }, { gan: '甲', zhi: '辰' }, { gan: '乙', zhi: '巳' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['煞官混逢']);
    const r4 = assessLuoyi2([{ gan: '戊', zhi: '酉' }, { gan: '戊', zhi: '子' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '亥' }], '乙');
    expect(r4.hits.map((h) => h.rank)).toEqual(['财禄坐马']);
    const r5 = assessLuoyi2([{ gan: '乙', zhi: '亥' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' }], '甲');
    expect(r5.hits.map((h) => h.rank)).toEqual(['马落空亡']);
  });
  it('1.3 一气为根+两干不杂（正例）+反例', () => {
    const r6 = assessLuoyi2([{ gan: '甲', zhi: '卯' }, { gan: '甲', zhi: '卯' }, { gan: '甲', zhi: '卯' }, { gan: '甲', zhi: '卯' }], '甲');
    expect(r6.hits.map((h) => h.rank)).toEqual(['一气为根']);
    const r7 = assessLuoyi2([{ gan: '甲', zhi: '午' }, { gan: '乙', zhi: '未' }, { gan: '甲', zhi: '午' }, { gan: '乙', zhi: '未' }], '甲');
    expect(r7.hits.map((h) => h.rank)).toEqual(['两干不杂']);
    const r0 = assessLuoyi2([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.4 summary+接线', () => {
    const r = assessLuoyi2([{ gan: '戊', zhi: '午' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '申' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r.summary).toContain('络绎赋批二');
    expect(reportSrc).toContain('assessLuoyi2');
    expect(reportSrc).toContain('B2123 络绎赋批二');
  });
});
