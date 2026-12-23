/**
 * B2177 锁：神峰通考格局段批四（杂气财官印绶格透干分支）4 判据
 */
import { describe, it, expect } from 'vitest';
import { assessShenfengGe4 } from '../../src/engine/bazi/bazi_shenfeng_ge4.ts';
import { readFileSync } from 'node:fs';

const mk = (p: string[][]) => p.map(([gan, zhi]) => ({ gan, zhi }));
const ranks = (p: string[][], dg: string) => assessShenfengGe4(mk(p as any), dg).hits.map((h) => h.rank);

describe('B2177 神峰通考格局段批四', () => {
  it('r1 杂气财官透干格：丙日辰月透癸官', () => {
    expect(ranks([['癸', '丑'], ['丙', '辰'], ['丙', '子'], ['甲', '午']], '丙')).toEqual(['杂气财官透干格']);
  });
  it('r2 杂气印绶透干格：丙日辰月透乙印', () => {
    expect(ranks([['乙', '卯'], ['丙', '辰'], ['丙', '申'], ['戊', '子']], '丙')).toEqual(['杂气印绶透干格']);
  });
  it('r3 压伏忌：官透遇食伤压伏', () => {
    expect(ranks([['癸', '丑'], ['丙', '辰'], ['戊', '子'], ['癸', '丑']], '丙'))
      .toEqual(['杂气财官透干格', '压伏忌·官遇食伤']);
  });
  it('r4 闭锢：库藏财官印俱不透', () => {
    expect(ranks([['庚', '午'], ['庚', '辰'], ['丙', '寅'], ['辛', '卯']], '丙'))
      .toEqual(['少年不发库中人']);
  });
  it('r0 反例：月支子非四季→空命中', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '申'], ['壬', '戌']], '甲')).toEqual([]);
  });
  it('w1 引擎接线存续（sfg4）', () => {
    const wire = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(wire).toContain("assessShenfengGe4 } from './bazi_shenfeng_ge4.ts'");
    expect(wire).toContain('const sfg4 = assessShenfengGe4');
  });
  it('w2 台账 B2177（七百三十二）落账', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2177（七百三十二');
    expect(led).toContain('assessShenfengGe4');
  });
  it('w3 前批 B2175/B2176 存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_shenfeng_ge3.ts', 'utf-8')).toContain('assessShenfengGe3');
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('const sfg3 = assessShenfengGe3');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2176（七百三十一');
  });
});
