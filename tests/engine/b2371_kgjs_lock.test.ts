/** B2371 锁：渊海论魁罡/金神 3 判 */
import { describe, it, expect } from 'vitest';
import { assessYuanhaiKgJs } from '../../src/engine/bazi/bazi_yuanhai_kgjs.ts';
import { readFileSync } from 'node:fs';

type P = { gan: string; zhi: string };
const m = (s: string): P[] => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));

describe('B2371 渊海魁罡金神', () => {
  it('魁罡见财官：庚戌日+甲乙财透', () => {
    const r = assessYuanhaiKgJs(m('甲申,乙酉,庚戌,丁亥'), '庚');
    expect(r.map((x) => x.verse)).toContain('魁罡见财官');
  });
  it('魁罡被冲：庚辰日+戌支', () => {
    const r = assessYuanhaiKgJs(m('甲戌,丙子,庚辰,丙子'), '庚');
    expect(r.map((x) => x.verse)).toContain('魁罡被冲');
  });
  it('金神带刃：癸酉时+庚日刃酉', () => {
    const r = assessYuanhaiKgJs(m('甲寅,丙子,庚午,癸酉'), '庚');
    expect(r.map((x) => x.verse)).toContain('金神带杀刃');
  });
  it('金神入火局：乙丑时+寅午戌全', () => {
    const r = assessYuanhaiKgJs(m('甲寅,丙午,戊戌,乙丑'), '戊');
    expect(r.map((x) => x.verse)).toContain('金神入火局');
  });
  it('反例：非魁罡日无财官判', () => {
    expect(assessYuanhaiKgJs(m('甲申,乙酉,甲戌,丁亥'), '甲').length).toBe(0);
  });
  it('引语唯一性', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    expect(t.split('一见财官，祸患立至').length - 1).toBe(1);
    expect(t.split('冲者太众').length - 1).toBe(1);
    expect(t.split('入火乡为胜').length - 1).toBe(1);
  });
  it('接线存在', () => {
    const s = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(s).toContain('assessYuanhaiKgJs');
  });
  it('台账含 B2371 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2371（九百二十六');
  });
});
