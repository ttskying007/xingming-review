/** B2419 锁：渊海造微论五行偏枯 5 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZaoweiLun } from '../../src/engine/bazi/bazi_zaowei_lun.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessZaoweiLun(mk(s)).map((n) => n.verse);

describe('B2419 造微论 5 判', () => {
  it('木繁无金', () => { expect(verses('甲寅,乙卯,甲辰,乙丑')).toEqual(['木繁无金']); });
  it('火炎无水', () => { expect(verses('丙午,丁巳,丙戌,丁丑')).toEqual(['火炎无水']); });
  it('水泛无土', () => { expect(verses('壬子,癸亥,壬寅,癸卯')).toEqual(['水泛无土']); });
  it('土重无木', () => { expect(verses('戊戌,己未,戊辰,己丑')).toEqual(['土重无木']); });
  it('金坚无火', () => { expect(verses('庚申,辛酉,庚戌,辛丑')).toEqual(['金坚无火']); });
  it('有官杀五行不判', () => { expect(verses('甲寅,乙卯,甲辰,庚午')).toEqual([]); });
  it('同类不足不判', () => { expect(verses('甲戌,己卯,甲辰,己巳')).toEqual([]); });
  it('引语唯一性 5/5', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    for (const q of ['末岁孤穷', '早年夭折', '土以隄防', '遂归愚浊', '终是兇顽']) {
      expect(t.split(q).length - 1).toBe(1);
    }
  });
  it('接线 comprehensive_report 存在', () => {
    const t = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(t).toContain('assessZaoweiLun');
  });
  it('台账含 B2419 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2419（九百七十四');
  });
});
