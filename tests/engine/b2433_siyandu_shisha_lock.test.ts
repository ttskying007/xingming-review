/** B2433 锁：渊海四言独步时杀根气 2 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessSiyanduYuanhai } from '../../src/engine/bazi/bazi_siyandu_yuanhai.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessSiyanduYuanhai(mk(s)).map((n) => n.verse);

describe('B2433 四言独步时杀根气', () => {
  it('时杀无根：庚透时干、支主气无金', () => { expect(verses('甲子,丙寅,甲子,庚午')).toEqual(['时杀无根']); });
  it('时杀多根：庚透时干、申申双金根', () => { expect(verses('甲子,丙申,甲子,庚申')).toEqual(['时杀多根']); });
  it('1 根中间态不判', () => { expect(verses('甲子,丙寅,甲子,庚申')).toEqual([]); });
  it('时干非七杀不判', () => { expect(verses('甲子,丙寅,甲子,丙寅')).toEqual([]); });
  it('引语唯一性 2/2', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['时杀无根，杀旺取贵', '时杀多根，杀旺不利']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessSiyanduYuanhai');
  });
  it('台账含 B2433 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2433（九百八十八');
  });
});
