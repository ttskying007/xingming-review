/** B2387 锁：渊海论官星太过/论印綬 5 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiGuanYin } from '../../src/engine/bazi/bazi_yuanhai_guanyin.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiGuanYin(mk(s)).map((n) => n.verse);

describe('B2385 渊海官星太过/印綬 5 判', () => {
  it('官杀暗藏多', () => {
    expect(verses('庚辰,丙戌,癸丑,丁巳')).toContain('官杀暗藏多');
  });
  it('官多则杂（官透≥2 杀不现）', () => {
    expect(verses('辛未,辛巳,甲辰,丁卯')).toContain('官多则杂');
  });
  it('印三判：月/年/时支藏印', () => {
    const r = verses('辛亥,庚子,甲辰,乙亥');
    expect(r).toContain('印得父母力');
    expect(r).toContain('印得祖宗力');
    expect(r).toContain('印得子孙力');
  });
  it('反例：壬日天干露官杀不判暗藏', () => {
    expect(verses('戊辰,戊戌,壬子,丙午')).not.toContain('官杀暗藏多');
  });
  it('反例：官透1+杀禄现=混杂线（B2375）不判官多则杂', () => {
    expect(verses('辛未,乙巳,甲申,丁卯')).not.toContain('官多则杂');
  });
  it('引语唯一性 5/5（预检=1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['官杀暗藏于中为多', '务要除而清之', '必得父母之力', '必得祖宗之力', '必得子孙之力']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiGuanYin');
    expect(t).toContain('B2387');
  });
  it('台账含 B2387 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2387（九百四十二');
  });
});
