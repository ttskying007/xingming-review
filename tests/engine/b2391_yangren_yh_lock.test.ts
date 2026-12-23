/** B2391 锁：渊海论阳刃 2 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiYangren } from '../../src/engine/bazi/bazi_yuanhai_yangren.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiYangren(mk(s)).map((n) => n.verse);

describe('B2391 渊海论阳刃 2 判', () => {
  it('杀刃俱全：甲日卯刃+庚杀透（语证原例）', () => {
    expect(verses('庚申,己卯,甲寅,丙子')).toEqual(['杀刃俱全']);
  });
  it('刃逢三合忌：甲日卯刃+亥未补全无杀', () => {
    expect(verses('辛亥,丁卯,甲辰,己未')).toEqual(['刃逢三合忌']);
  });
  it('两判同出：壬日子刃+戊杀透+申辰补全', () => {
    expect(verses('戊申,庚子,壬辰,庚戌')).toEqual(['杀刃俱全', '刃逢三合忌']);
  });
  it('反例：无刃', () => {
    expect(verses('庚申,己巳,甲寅,丙子')).toEqual([]);
  });
  it('反例：乙日五阴无刃', () => {
    expect(verses('庚申,己卯,乙卯,丙子')).toEqual([]);
  });
  it('引语唯一性 4/4（预检=1）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['杀无刃不显', '刃无杀不威', '非常人有之', '忌三合']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiYangren');
    expect(t).toContain('B2391');
  });
  it('台账含 B2391 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2391（九百四十六');
  });
});
