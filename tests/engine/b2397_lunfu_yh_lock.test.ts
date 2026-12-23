/** B2397 锁：渊海论父 2 判（增量于 B2381 六亲总篇） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiLunFu } from '../../src/engine/bazi/bazi_yuanhai_lunfu.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiLunFu(mk(s)).map((n) => n.verse);

describe('B2397 渊海论父 2 判', () => {
  it('父星衰绝疾少靠：丙日庚财透+支无申巳', () => {
    expect(verses('庚午,丁卯,丙子,癸丑')).toEqual(['父星衰绝疾少靠']);
  });
  it('父星衰绝：甲日戊财透+支午卯辰丑', () => {
    expect(verses('戊午,丁卯,甲辰,辛丑')).toEqual(['父星衰绝疾少靠']);
  });
  it('父临生旺享福：甲日戊财透+支巳（土禄）', () => {
    expect(verses('戊午,丁卯,甲辰,己巳')).toEqual(['父临生旺享福']);
  });
  it('反例：无偏财透干（庚=甲之七杀非财）', () => {
    expect(verses('庚午,丁卯,甲辰,壬申')).toEqual([]);
  });
  it('父衰绝：庚日甲财透+支无寅亥', () => {
    expect(verses('甲午,丁丑,庚辰,丙子')).toEqual(['父星衰绝疾少靠']);
  });
  it('引语唯一性 2/2（预检=1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['主有疾少靠', '享父之福']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiLunFu');
    expect(t).toContain('B2397');
  });
  it('台账含 B2397 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2397（九百五十二');
  });
});
