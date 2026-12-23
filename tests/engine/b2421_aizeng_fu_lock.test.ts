/** B2421 锁：渊海爱憎赋 3 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessAizengFu } from '../../src/engine/bazi/bazi_aizeng_fu.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessAizengFu(mk(s)).map((n) => n.verse);

describe('B2421 爱憎赋 3 判', () => {
  it('五行相生（干序顺生）', () => { expect(verses('甲戌,丙寅,戊辰,庚申')).toEqual(['五行相生']); });
  it('四柱斗乱（互克对≥4）', () => { expect(verses('甲戌,庚午,甲辰,庚申')).toEqual(['四柱斗乱']); });
  it('斗乱+墓库并存', () => { expect(verses('庚戌,甲午,甲辰,己丑')).toEqual(['四柱斗乱', '日时居墓库']); });
  it('日时居墓库', () => { expect(verses('甲戌,丙寅,丁丑,己未')).toEqual(['日时居墓库']); });
  it('无触发反例', () => { expect(verses('甲戌,丙寅,戊辰,壬子')).toEqual([]); });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['四柱斗乱兮', '五行相生兮', '日时居墓库']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessAizengFu');
  });
  it('台账含 B2421 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2421（九百七十六');
  });
});
