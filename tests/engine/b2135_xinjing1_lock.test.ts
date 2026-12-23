/**
 * B2135 锁：心镜五七赋批一（6 判据）
 * 判据：日坐禄/时日夹禄/时日一气/羊刃煞/日坐食合/时官坐旺；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXinjing1 } from '../../src/engine/bazi/bazi_xinjing_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2135 心镜五七赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('日逢贵地见禄马壮歳登科甲');
    expect(corpus).toContain('时日若逢夹禄位为官必清贵');
    expect(corpus).toContain('五行时日无相杂为官多显达');
    expect(corpus).toContain('羊刃重重又见煞大贵登科甲');
    expect(corpus).toContain('日坐食支又合干九卿三公');
    expect(corpus).toContain('时遇官星生旺位子孙成行队');
  });
  it('0.2 台账 B2135 条目已登记', () => {
    expect(ledger).toContain('B2135（六百九十');
  });
  it('1.1 日坐禄+时日夹禄+时日一气（正例）', () => {
    const r1 = assessXinjing1([{ gan: '壬', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['日坐禄']);
    const r2 = assessXinjing1([{ gan: '庚', zhi: '戌' }, { gan: '戊', zhi: '子' }, { gan: '丙', zhi: '辰' }, { gan: '壬', zhi: '午' }], '丙');
    expect(r2.hits.map((h) => h.rank)).toEqual(['时日夹禄']);
    const r3 = assessXinjing1([{ gan: '庚', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '乙', zhi: '卯' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['时日一气']);
  });
  it('1.2 羊刃煞+日坐食合+时官坐旺（正例）', () => {
    const r4 = assessXinjing1([{ gan: '辛', zhi: '卯' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '卯' }], '甲');
    expect(r4.hits.map((h) => h.rank)).toEqual(['羊刃煞']);
    const r5 = assessXinjing1([{ gan: '壬', zhi: '辰' }, { gan: '庚', zhi: '子' }, { gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '丑' }], '丙');
    expect(r5.hits.map((h) => h.rank)).toEqual(['日坐食合']);
    const r6 = assessXinjing1([{ gan: '壬', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '酉' }], '甲');
    expect(r6.hits.map((h) => h.rank)).toEqual(['时官坐旺']);
  });
  it('1.3 反例+summary', () => {
    const r0 = assessXinjing1([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '卯' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r = assessXinjing1([{ gan: '壬', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r.summary).toContain('心镜五七赋批一');
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessXinjing1');
    expect(reportSrc).toContain('B2135 心镜五七赋批一');
  });
});
