/** B2423 锁：渊海万金赋 2 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWajinFu } from '../../src/engine/bazi/bazi_wajin_fu.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessWajinFu(mk(s)).map((n) => n.verse);

describe('B2423 万金赋 2 判', () => {
  it('财带杀来（日/时透财+他干七杀）', () => { expect(verses('甲戌,壬申,戊辰,癸亥')).toEqual(['财带杀来']); });
  it('官不逢伤（正官透+无伤官劫财）', () => { expect(verses('辛巳,丙子,甲申,癸酉')).toEqual(['官不逢伤']); });
  it('两判并存', () => { expect(verses('庚戌,辛巳,甲戌,己巳')).toEqual(['财带杀来', '官不逢伤']); });
  it('无触发反例（劫财破格）', () => { expect(verses('甲戌,丙寅,丁丑,己未')).toEqual([]); });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['生怕干头带杀来', '寿山高耸岂能摧']) expect(t.split(q).length - 1).toBe(1);
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessWajinFu');
  });
  it('台账含 B2423 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2423（九百七十八');
  });
});
