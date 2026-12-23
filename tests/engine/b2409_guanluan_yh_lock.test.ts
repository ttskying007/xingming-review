/** B2409 锁：渊海孤鸾煞/阴错阳差 2 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanhaiGuLuan } from '../../src/engine/bazi/bazi_yuanhai_guanluan.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessYuanhaiGuLuan(mk(s)).map((n) => n.verse);

describe('B2409 渊海孤鸾煞/阴错阳差 2 判', () => {
  it('孤鸾日 甲寅', () => expect(verses('庚午,丁卯,甲寅,丙寅')).toEqual(['孤鸾日煞']));
  it('孤鸾日 戊午', () => expect(verses('庚午,丁卯,戊午,丙辰')).toEqual(['孤鸾日煞']));
  it('阴错阳差日 辛酉', () => expect(verses('庚午,丁卯,辛酉,丙寅')).toEqual(['阴错阳差']));
  it('反例 甲子日 空判', () => expect(verses('庚午,丁卯,甲子,丙寅')).toEqual([]));
  it('引语唯一性 3/3', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['木虎孀无婿', '主女寡而男孤', '不利嫁娶']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessYuanhaiGuLuan');
    expect(t).toContain('B2409');
  });
  it('台账含 B2409 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2409（九百六十四');
  });
});
