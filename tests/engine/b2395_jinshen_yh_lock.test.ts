/** B2393 锁：渊海论金神 2 判（增量于 B1662 金神带杀） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiJinShen } from '../../src/engine/bazi/bazi_yuanhai_jinshen.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiJinShen(mk(s)).map((n) => n.verse);

describe('B2395 渊海论金神 2 判', () => {
  it('金神杀刃真贵人：甲日癸酉时+庚杀透+卯刃', () => {
    expect(verses('庚午,丁卯,甲辰,癸酉')).toEqual(['金神杀刃真贵人']);
  });
  it('金神火局贵命：乙丑时+寅午戌全（无杀）', () => {
    expect(verses('壬寅,丙午,甲戌,乙丑')).toEqual(['金神火局贵命']);
  });
  it('杀刃：丙日己巳时+壬杀透+午刃', () => {
    expect(verses('壬辰,丙午,丙子,己巳')).toEqual(['金神杀刃真贵人']);
  });
  it('反例：时柱非金神三时', () => {
    expect(verses('庚午,丁卯,甲辰,辛未')).toEqual([]);
  });
  it('反例：金神时+杀透但无刃支', () => {
    expect(verses('庚午,戊辰,甲申,己巳')).toEqual([]);
  });
  it('引语唯一性 2/2（预检=1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['更带七杀', '四柱有火局']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiJinShen');
    expect(t).toContain('B2395');
  });
  it('台账含 B2395 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2395（九百五十');
  });
});
