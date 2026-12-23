/**
 * B2173 锁：神峰通考格局段批二（谬说类辟谬+拱禄拱贵）5 判据
 */
import { describe, it, expect } from 'vitest';
import { assessShenfengGe2 } from '../../src/engine/bazi/bazi_shenfeng_ge2.ts';
import { readFileSync } from 'node:fs';

const mk = (p: string[][]) => p.map(([gan, zhi]) => ({ gan, zhi }));
const ranks = (p: string[][], dg: string) => assessShenfengGe2(mk(p as any), dg).hits.map((h) => h.rank);

describe('B2173 神峰通考格局段批二', () => {
  it('r1 辟谬·日贵格：丁酉日', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['丁', '酉'], ['壬', '寅']], '丁'))
      .toContain('辟谬·日贵格');
  });
  it('r2 辟谬·日德格：戊辰日', () => {
    expect(ranks([['壬', '申'], ['壬', '戌'], ['戊', '辰'], ['壬', '子']], '戊'))
      .toContain('辟谬·日德格');
  });
  it('r3 辟谬·魁罡格：庚戌日', () => {
    expect(ranks([['甲', '子'], ['丙', '寅'], ['庚', '戌'], ['丁', '丑']], '庚'))
      .toContain('辟谬·魁罡格');
  });
  it('r4 拱禄格：癸亥日癸丑时拱子（年月无子）', () => {
    expect(ranks([['辛', '未'], ['乙', '未'], ['癸', '亥'], ['癸', '丑']], '癸'))
      .toContain('拱禄格');
  });
  it('r5 拱贵格：甲申日甲戌时拱酉（年月无酉）', () => {
    expect(ranks([['丙', '寅'], ['庚', '午'], ['甲', '申'], ['甲', '戌']], '甲'))
      .toContain('拱贵格');
  });
  it('r0 反例：甲申日非四组日柱且日时不在十组配对→空命中', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '申'], ['壬', '戌']], '甲')).toEqual([]);
  });
  it('x1 填实忌讳：癸亥日癸丑时但年支见子→不触发', () => {
    expect(ranks([['甲', '子'], ['丙', '子'], ['癸', '亥'], ['癸', '丑']], '癸'))
      .not.toContain('拱禄格');
  });
  it('w1 引擎接线存续（sfg2）', () => {
    const wire = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(wire).toContain("assessShenfengGe2 } from './bazi_shenfeng_ge2.ts'");
    expect(wire).toContain('const sfg2 = assessShenfengGe2');
  });
  it('w2 台账 B2173（七百二十八）落账', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2173（七百二十八');
    expect(led).toContain('assessShenfengGe2');
  });
  it('w3 前批 B2171/B2172 存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_shenfeng_ge1.ts', 'utf-8')).toContain('assessShenfengGe1');
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('const sfg1 = assessShenfengGe1');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2172（七百二十七');
  });
});
