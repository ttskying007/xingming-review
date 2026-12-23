/** B2425 锁：渊海渊源集说 5 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanyuanJishuo } from '../../src/engine/bazi/bazi_yuanyuan_jishuo.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanyuanJishuo(mk(s)).map((n) => n.verse);

describe('B2425 渊源集说 5 判', () => {
  it('官星遇劫+用财劫夺+财旺生官并存', () => { expect(verses('辛巳,乙酉,甲申,戊子')).toEqual(['官星遇劫', '用财劫夺', '财旺生官']); });
  it('伤官佩印', () => { expect(verses('丁巳,癸丑,甲子,庚午')).toEqual(['伤官佩印']); });
  it('伤官佩印+印绶得劫并存', () => { expect(verses('癸酉,乙亥,甲午,丁卯')).toEqual(['伤官佩印', '印绶得劫']); });
  it('财旺生官', () => { expect(verses('己巳,辛未,甲戌,戊辰')).toEqual(['财旺生官']); });
  it('无触发反例', () => { expect(verses('甲戌,丙寅,戊辰,壬子')).toEqual([]); });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['虽官无贵', '一生贫困', '伤官要见印綬', '财旺生官，少年承业', '得劫财为贵']) {
      expect(t.split(q).length - 1, q).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessYuanyuanJishuo');
  });
  it('台账含 B2425 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2425（九百八十');
  });
});
