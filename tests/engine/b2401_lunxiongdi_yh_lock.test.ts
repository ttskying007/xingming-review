/** B2401 锁：渊海论兄弟姐妹 4 判（增量于 B2381/B2325/B2399） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiLunXiongDi } from '../../src/engine/bazi/bazi_yuanhai_lunxiongdi.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiLunXiongDi(mk(s)).map((n) => n.verse);

describe('B2401 渊海论兄弟姐妹 4 判', () => {
  it('见杀剋兄：甲日甲比透+庚杀透', () => {
    expect(verses('庚午,丁卯,甲子,甲戌')).toEqual(['见杀剋兄']);
  });
  it('见官伤弟：甲日乙比透+辛官透', () => {
    expect(verses('辛未,丁卯,甲子,乙丑')).toEqual(['见官伤弟']);
  });
  it('比劫多夺财：甲乙寅卯计5+庚杀同出', () => {
    expect(verses('甲寅,乙卯,甲子,庚午')).toEqual(['见杀剋兄', '比劫多夺财']);
  });
  it('月禄兄旺弟衰：甲日寅月+庚杀同出', () => {
    expect(verses('庚辰,戊寅,甲子,丙寅')).toEqual(['见杀剋兄', '月禄兄旺弟衰']);
  });
  it('反例：丙日无比劫+月支丑非禄 → []', () => {
    expect(verses('庚辰,己丑,丙子,辛卯')).toEqual([]);
  });
  it('引语唯一性 4/4（预检=1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['则剋兄', '则伤弟', '夺财不和', '主兄旺弟衰']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiLunXiongDi');
    expect(t).toContain('B2401');
  });
  it('台账含 B2401 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2401（九百五十六');
  });
});
