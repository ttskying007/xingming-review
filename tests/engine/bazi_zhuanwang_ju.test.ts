/**
 * 批次38 回归：专旺五格按《三命通会》卷六收紧——入格要求地支三合局全或三会方全
 * 文献：docs/古籍原文/三命通会_殆知阁.txt @206049（曲直·亥卯未局）、@206172（炎上·寅午戌局）、
 *       @206277（从革·巳酉丑局）、@187552（润下/井栏·申子辰局）、@470774（总诀·戊巳局全四季）
 */
import { describe, it, expect } from 'vitest';

import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import type { BaziChart } from '../../src/engine/types';

function mkChart(pillars: Array<[string, string]>): BaziChart {
  const [y, m, d, h] = pillars;
  return {
    year: { gan: y[0], zhi: y[1] },
    month: { gan: m[0], zhi: m[1] },
    day: { gan: d[0], zhi: d[1] },
    hour: { gan: h[0], zhi: h[1] },
    majorLucks: [],
    shenSha: [],
  } as unknown as BaziChart;
}

function has(chart: BaziChart, name: string): boolean {
  return detectBaziPatterns(chart, calculateBaziScoring(chart as any)).some(p => p.patternName === name);
}

describe('专旺五格·三命通会卷六入格条件（批次38 收紧）', () => {
  it('曲直格：甲日+亥卯未局全 命中', () => {
    // 甲寅 丁卯 甲亥? —— 用标准：甲寅 乙亥 甲卯 乙未（亥卯未全）
    expect(has(mkChart([['甲', '寅'], ['乙', '亥'], ['甲', '卯'], ['乙', '未']]), '曲直格')).toBe(true);
  });
  it('曲直格：四柱全木但地支不成局 → 不入格（原文「若无亥有卯止是木之本气」）', () => {
    // 甲寅 乙卯 甲寅 乙卯：全木但寅卯重复，无亥未，不成亥卯未局也不成寅卯辰方（缺辰）
    expect(has(mkChart([['甲', '寅'], ['乙', '卯'], ['甲', '寅'], ['乙', '卯']]), '曲直格')).toBe(false);
  });
  it('曲直格：甲寅卯辰三会方全（寅卯辰） 命中', () => {
    expect(has(mkChart([['甲', '寅'], ['乙', '卯'], ['甲', '辰'], ['乙', '卯']]), '曲直格')).toBe(true);
  });
  it('炎上格：丙日+寅午戌局全 命中；全火不成局 不命中', () => {
    expect(has(mkChart([['丙', '寅'], ['甲', '午'], ['丙', '戌'], ['乙', '未']]), '炎上格')).toBe(true);
    expect(has(mkChart([['丙', '午'], ['丁', '巳'], ['丙', '午'], ['丁', '巳']]), '炎上格')).toBe(false);
  });
  it('从革格：庚日+巳酉丑局全 命中；全金不成局 不命中', () => {
    expect(has(mkChart([['庚', '巳'], ['乙', '酉'], ['庚', '丑'], ['辛', '巳']]), '从革格')).toBe(true);
    expect(has(mkChart([['庚', '申'], ['辛', '酉'], ['庚', '申'], ['辛', '酉']]), '从革格')).toBe(false);
  });
  it('润下格：壬日+申子辰局全 命中', () => {
    expect(has(mkChart([['壬', '申'], ['壬', '子'], ['壬', '辰'], ['癸', '子']]), '润下格')).toBe(true);
  });
  it('稼穑格：辰戌丑未四季全 命中；全土不成四季 不命中', () => {
    expect(has(mkChart([['戊', '辰'], ['戊', '戌'], ['己', '丑'], ['戊', '未']]), '稼穑格')).toBe(true);
    // 己巳 戊寅 己巳 戊寅：全土（藏干含土）但支不成四季 → 不入格
    expect(has(mkChart([['己', '巳'], ['戊', '寅'], ['己', '巳'], ['戊', '寅']]), '稼穑格')).toBe(false);
  });
});
