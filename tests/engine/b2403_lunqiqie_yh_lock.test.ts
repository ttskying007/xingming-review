/** B2403 锁：渊海论妻妾 6 判（增量于 B2381/B2383/B2397） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiLunQiQie } from '../../src/engine/bazi/bazi_yuanhai_lunqiqie.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiLunQiQie(mk(s)).map((n) => n.verse);

describe('B2403 渊海论妻妾 6 判', () => {
  it('比劫透剋妻：甲日乙透+无财透', () => {
    expect(verses('乙丑,丁卯,甲子,庚午')).toEqual(['比劫透剋妻']);
  });
  it('财衰妻疾：己正财透+支无巳申', () => {
    expect(verses('己丑,丁卯,甲子,庚午')).toEqual(['财衰妻疾']);
  });
  it('财衰+妾胜同出：戊偏财透+支无禄长生', () => {
    expect(verses('戊辰,丁卯,甲子,庚午')).toEqual(['财衰妻疾', '偏财得位妾胜妻']);
  });
  it('财旺和顺+妾胜同出：戊偏财透+支申=土长生', () => {
    expect(verses('戊申,丁卯,甲子,丙午')).toEqual(['财旺妻妾和顺', '偏财得位妾胜妻']);
  });
  it('官杀重见招蛊：甲日庚辛双透', () => {
    expect(verses('庚午,辛巳,甲子,丁卯')).toEqual(['官杀重见招蛊']);
  });
  it('财多身弱：财干支计4+无比劫（支巳=土禄故和顺同出）', () => {
    expect(verses('戊辰,丁丑,甲午,己巳')).toEqual(['财旺妻妾和顺', '财多身弱']);
  });
  it('引语唯一性 6/6', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['剋妻也', '主妻有疾不贤', '妻妾和顺', '妻招干蛊', '妾胜于妻', '妻反胜夫']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiLunQiQie');
    expect(t).toContain('B2403');
  });
  it('台账含 B2403 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2403（九百五十八');
  });
});
