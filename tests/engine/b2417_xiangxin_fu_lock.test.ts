/** B2417 锁：渊海相心赋十神心性 6 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiangxinFu } from '../../src/engine/bazi/bazi_xiangxin_fu.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessXiangxinFu(mk(s)).map((n) => n.verse);

describe('B2417 相心赋 6 判', () => {
  it('正官透 → 官星恺悌', () => {
    expect(verses('甲戌,辛未,甲辰,己巳')).toEqual(['官星恺悌']);
  });
  it('正印透 → 正印主智', () => {
    expect(verses('甲戌,癸酉,甲辰,己巳')).toEqual(['正印主智']);
  });
  it('食神透 → 食神体厚', () => {
    expect(verses('甲戌,丙寅,甲辰,己巳')).toEqual(['食神体厚']);
  });
  it('七杀透 → 七杀如虎', () => {
    expect(verses('甲戌,庚午,甲辰,己巳')).toEqual(['七杀如虎']);
  });
  it('偏印透 → 枭印当权', () => {
    expect(verses('甲戌,壬申,甲辰,己巳')).toEqual(['枭印当权']);
  });
  it('伤官透无官杀 → 伤官伤尽', () => {
    expect(verses('甲戌,丁卯,甲辰,己巳')).toEqual(['伤官伤尽']);
  });
  it('伤官透见官 → 官星恺悌而伤官伤尽被抑制', () => {
    expect(verses('甲戌,丁卯,甲辰,辛巳')).toEqual(['官星恺悌']);
  });
  it('引语唯一性 6/6', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['仁慈宽大', '丰身自在心慈', '善能饮食', '急躁如风', '始勤终惰', '多艺多能']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessXiangxinFu');
  });
  it('台账含 B2417 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2417（九百七十二');
  });
});
