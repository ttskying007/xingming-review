/** B2427 锁：渊海撮要法+五行太过段 6 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessCuoyaoFa } from '../../src/engine/bazi/bazi_cuoyao_fa.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessCuoyaoFa(mk(s)).map((n) => n.verse);

describe('B2427 撮要法+五行太过 6 判', () => {
  it('金多夭折', () => { expect(verses('庚申,辛酉,戊申,己酉')).toEqual(['金多夭折']); });
  it('水盛飘流', () => { expect(verses('壬子,癸亥,壬辰,癸亥')).toEqual(['水盛飘流']); });
  it('木旺则夭', () => { expect(verses('甲寅,乙卯,甲辰,乙卯')).toEqual(['木旺则夭']); });
  it('土多痴呆', () => { expect(verses('戊戌,己未,戊辰,己丑')).toEqual(['土多痴呆']); });
  it('火多顽愚', () => { expect(verses('丙午,丁巳,丙寅,丁巳')).toEqual(['火多顽愚']); });
  it('比肩逢杀', () => { expect(verses('甲辰,庚午,甲戌,丙寅')).toEqual(['比肩逢杀']); });
  it('平衡局反例', () => { expect(verses('甲子,丙寅,戊申,庚申')).toEqual([]); });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['比肩要逢七杀制', '金多夭折', '水盛飘流', '木旺则夭', '土多痴呆', '火多顽愚']) {
      expect(t.split(q).length - 1, q).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessCuoyaoFa');
  });
  it('台账含 B2427 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2427（九百八十二');
  });
});
