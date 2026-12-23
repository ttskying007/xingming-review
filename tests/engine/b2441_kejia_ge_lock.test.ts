/** B2441 锁：渊海子平百章论科甲歌 3 判 */
import { describe, it, expect } from 'vitest';
import { assessKejiaGe } from '../../src/engine/bazi/bazi_kejia_ge';
import { readFileSync } from 'node:fs';

describe('B2441 论科甲歌 3 判', () => {
  it('c1 财印两轻官杀足', () => {
    const r = assessKejiaGe([{ gan: '庚', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' }, { gan: '乙', zhi: '酉' }]);
    expect(r.map((h) => h.verse)).toEqual(['财印两轻官杀足']);
  });
  it('c2/c3 木生春令逢伤食', () => {
    const r2 = assessKejiaGe([{ gan: '庚', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '午' }, { gan: '乙', zhi: '卯' }]);
    expect(r2.map((h) => h.verse)).toEqual(['木生春令逢伤食']);
    const r3 = assessKejiaGe([{ gan: '庚', zhi: '午' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '卯' }]);
    expect(r3.map((h) => h.verse)).toEqual(['木生春令逢伤食']);
  });
  it('c4 非春月不命中 / c6 有根不判杀重身轻', () => {
    expect(assessKejiaGe([{ gan: '庚', zhi: '子' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '卯' }])).toEqual([]);
    expect(assessKejiaGe([{ gan: '庚', zhi: '申' }, { gan: '庚', zhi: '寅' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }])).toEqual([]);
  });
  it('c5 杀重身轻逢印作魁星', () => {
    const r = assessKejiaGe([{ gan: '庚', zhi: '申' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }]);
    expect(r.map((h) => h.verse)).toEqual(['杀重身轻逢印']);
    expect(r[0].quote).toContain('印綬');
  });
  it('引语唯一性+接线', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('财印两轻官杀足').length - 1).toBe(1);
    expect(t.split('木生春令逢伤食').length - 1).toBe(1);
    expect(t.split('杀重身轻休道弱').length - 1).toBe(1);
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain("assessKejiaGe(shidiPillars)");
    expect(rep).toContain('论科甲歌');
  });
  it('台账含 B2441 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2441（九百九十六');
  });
});
