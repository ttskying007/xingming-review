/** B2431 锁：渊海人鑑论 4 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessRenjianLun } from '../../src/engine/bazi/bazi_renjian_lun.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessRenjianLun(mk(s)).map((n) => n.verse);

describe('B2431 人鑑论', () => {
  it('年逢官贵：辛透年干（+时干乙劫财夺马）', () => { expect(verses('辛卯,丙寅,甲子,乙丑')).toEqual(['年逢官贵', '劫财夺马']); });
  it('时值偏财：戊透时干', () => { expect(verses('甲寅,丙寅,甲子,戊辰')).toEqual(['时值偏财']); });
  it('岁月劫夺：乙透年干', () => { expect(verses('乙卯,丙寅,甲子,戊辰')).toEqual(['时值偏财', '岁月劫夺']); });
  it('劫财夺马：乙透时干', () => { expect(verses('甲寅,丙寅,甲子,乙丑')).toEqual(['劫财夺马']); });
  it('引语唯一性 4/4', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['时值偏财', '年逢官贵', '岁月若临劫夺', '劫财夺马岁时逢']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessRenjianLun');
  });
  it('台账含 B2431 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2431（九百八十六');
  });
});
