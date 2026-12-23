/**
 * B2101 锁：金鼎神秘赋批十六——4 rank（华盖夹贵自死绝/咸池躭迷/羊刃财利/三合辰戌时）
 * 教训：①华盖支含年支/日支自身（bazi_engine 同口径 zhi===getHuagai(y/d)）——反例须年日支华盖支均不在柱；②丙贵亥@丙=绝（华盖夹贵共振须去贵）；③咸池/华盖双表年日双基准。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding16 } from '../../src/engine/bazi/bazi_jinding_16.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2101 金鼎神秘赋批十六锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('华葢夹贵与三竒虽云吉煞');
    expect(corpus).toContain('自死自絶自生旺则无吉助');
    expect(corpus).toContain('生旺太过而兼带干鬼');
    expect(corpus).toContain('咸池为酒色之星');
    expect(corpus).toContain('羊刃乃防恶之物遇之则财利是图');
    expect(corpus).toContain('三合生人辰戌时');
  });
  it('0.2 台账 B2101 条目已登记', () => {
    expect(ledger).toContain('B2101（六百五十六');
  });
  it('1.1 华盖夹贵自死绝（贵支死墓绝；华盖/贵不在柱反例）', () => {
    const r1 = assessJinding16([{ gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '丑' }, { gan: '庚', zhi: '巳' }, { gan: '丙', zhi: '子' }], '庚');
    expect(r1.hits.find((h) => h.rank === '华盖夹贵')).toBeDefined();
    const r1b = assessJinding16([{ gan: '乙', zhi: '子' }, { gan: '丁', zhi: '丑' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }], '庚');
    expect(r1b.hits.find((h) => h.rank === '华盖夹贵')).toBeUndefined();
  });
  it('1.2 咸池躭迷（年/日组咸池在柱；不在柱反例）', () => {
    const r2 = assessJinding16([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '午' }, { gan: '乙', zhi: '丑' }, { gan: '己', zhi: '卯' }], '乙');
    expect(r2.hits.find((h) => h.rank === '咸池躭迷')).toBeDefined();
    const r2b = assessJinding16([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '寅' }, { gan: '乙', zhi: '丑' }, { gan: '己', zhi: '卯' }], '乙');
    expect(r2b.hits.find((h) => h.rank === '咸池躭迷')).toBeUndefined();
  });
  it('1.3 羊刃财利（五阳干刃支在柱；无刃反例+华盖共振规避）', () => {
    const r3 = assessJinding16([{ gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '己', zhi: '亥' }], '丙');
    expect(r3.hits.find((h) => h.rank === '羊刃财利')).toBeDefined();
    const r3b = assessJinding16([{ gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '庚', zhi: '子' }], '丙');
    expect(r3b.hits.find((h) => h.rank === '羊刃财利')).toBeUndefined();
    expect(r3b.hits.find((h) => h.rank === '华盖夹贵')).toBeUndefined();
  });
  it('1.4 三合辰戌时（时支辰/戌+日支非四库；时支非辰戌反例）', () => {
    const r4 = assessJinding16([{ gan: '壬', zhi: '申' }, { gan: '辛', zhi: '亥' }, { gan: '乙', zhi: '卯' }, { gan: '丙', zhi: '辰' }], '乙');
    expect(r4.hits.find((h) => h.rank === '三合辰戌时')).toBeDefined();
    const r4b = assessJinding16([{ gan: '壬', zhi: '申' }, { gan: '辛', zhi: '亥' }, { gan: '乙', zhi: '卯' }, { gan: '丙', zhi: '寅' }], '乙');
    expect(r4b.hits.find((h) => h.rank === '三合辰戌时')).toBeUndefined();
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding16([{ gan: '壬', zhi: '申' }, { gan: '辛', zhi: '亥' }, { gan: '乙', zhi: '卯' }, { gan: '丙', zhi: '辰' }], '乙');
    expect(r.summary).toContain('金鼎神秘赋批十六');
    expect(reportSrc).toContain('assessJinding16');
    expect(reportSrc).toContain('B2101 金鼎神秘赋批十六');
  });
});
