/** B2311 锁：三命通会·论庚辛（十干四季用神庚辛段十三判） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessGengxinSiji } from '../../src/engine/bazi/bazi_gengxin_siji';

const P = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const v = (notes: { verse: string }[]) => notes.map((n) => n.verse);

describe('B2311 论庚辛十三判', () => {
  it('r1 春财忌比劫', () => {
    expect(v(assessGengxinSiji({ dayGan: '庚', pillars: P('乙卯,丁卯,庚子,辛未') }))).toEqual(['春财忌比劫']);
  });
  it('r2 春官煞混杂', () => {
    expect(v(assessGengxinSiji({ dayGan: '庚', pillars: P('丙寅,丁卯,庚子,戊寅') }))).toEqual(['春官煞混杂']);
  });
  it('r3 庚夏煞喜制', () => {
    expect(v(assessGengxinSiji({ dayGan: '庚', pillars: P('丙午,甲午,庚子,壬午') }))).toEqual(['庚夏煞喜制']);
  });
  it('r4 辛夏丙合', () => {
    expect(v(assessGengxinSiji({ dayGan: '辛', pillars: P('丙午,甲午,辛丑,己丑') }))).toEqual(['辛夏丙合']);
  });
  it('r5 庚秋煞最吉', () => {
    expect(v(assessGengxinSiji({ dayGan: '庚', pillars: P('丙申,丁酉,庚辰,壬申') }))).toEqual(['庚秋煞最吉']);
  });
  it('r6 辛秋多丙吉（不触孤丙）', () => {
    expect(v(assessGengxinSiji({ dayGan: '辛', pillars: P('丙申,丙申,辛巳,丁酉') }))).toEqual(['辛秋多丙吉']);
  });
  it('r7 辛秋孤丙', () => {
    expect(v(assessGengxinSiji({ dayGan: '辛', pillars: P('丙申,戊申,辛丑,戊子') }))).toEqual(['辛秋孤丙']);
  });
  it('r8 金水寒', () => {
    expect(v(assessGengxinSiji({ dayGan: '辛', pillars: P('癸亥,癸子,辛亥,戊子') }))).toEqual(['金水寒']);
  });
  it('r9 庚冬火暖', () => {
    expect(v(assessGengxinSiji({ dayGan: '庚', pillars: P('丙子,丁亥,庚午,戊寅') }))).toEqual(['庚冬火暖']);
  });
  it('r10 庚午官印明', () => {
    expect(v(assessGengxinSiji({ dayGan: '庚', pillars: P('戊午,壬午,庚午,丁丑') }))).toEqual(['庚午官印明']);
  });
  it('r11 辛未卯坐财', () => {
    expect(assessGengxinSiji({ dayGan: '辛', pillars: P('丁卯,丙寅,辛未,戊戌') }).find((n) => n.verse === '辛未卯坐财')?.quote).toBe('辛未辛卯坐支财最宜丁丙向干来');
  });
  it('r12 辛巳戌寅贵', () => {
    expect(v(assessGengxinSiji({ dayGan: '辛', pillars: P('丙戌,戊戌,辛丑,戊戌') }))).toEqual(['辛巳戌寅贵']);
  });
  it('r13 庚丑亥时', () => {
    expect(assessGengxinSiji({ dayGan: '庚', pillars: P('壬子,己酉,庚辰,丁亥') }).find((n) => n.verse === '庚丑亥时')?.quote).toBe('庚日都宜丑亥时');
  });
  it('r14 引语核验+接线+台账', () => {
    const raw = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    const flat = (raw.match(/[一-鿿]/g) || []).join('');
    const qs = ['庚辛春月正逢财最忌干头比刼来', '官煞要分嫌混杂', '庚遇亥壬煞喜制', '辛逢丙合利名成', '遇煞最吉', '遇丙二三则吉', '孤立一丙乃小人', '丁丙无逢金水寒', '丙丁若来庚更暖', '丁巳齐明両可宜', '辛未辛卯坐支财最宜丁丙向干来', '贵乎丙火擢元神', '庚日都宜丑亥时'];
    for (const q of qs) expect(flat.split(q).length - 1, q).toBe(1);
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('论庚辛');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2311（八百六十六');
  });
});
