/**
 * B2175 锁：神峰通考格局段批三（聚福归禄/归禄忌刑冲/归禄忌倒食/冲天杀/紫暗星）5 判据
 */
import { describe, it, expect } from 'vitest';
import { assessShenfengGe3 } from '../../src/engine/bazi/bazi_shenfeng_ge3.ts';
import { readFileSync } from 'node:fs';

const mk = (p: string[][]) => p.map(([gan, zhi]) => ({ gan, zhi }));
const ranks = (p: string[][], dg: string) => assessShenfengGe3(mk(p as any), dg).hits.map((h) => h.rank);

describe('B2175 神峰通考格局段批三', () => {
  it('r1 聚福归禄：癸日子时+年支子重禄（张都统命例）', () => {
    expect(ranks([['甲', '子'], ['丙', '子'], ['癸', '丑'], ['壬', '子']], '癸')).toEqual(['聚福归禄']);
  });
  it('r2 归禄忌刑冲：癸日子时+年支午冲', () => {
    expect(ranks([['甲', '午'], ['庚', '辰'], ['癸', '卯'], ['癸', '子']], '癸'))
      .toEqual(['归禄忌刑冲']);
  });
  it('r3 归禄忌倒食：甲日寅时+时干壬枭', () => {
    expect(ranks([['庚', '戌'], ['丙', '子'], ['甲', '辰'], ['壬', '寅']], '甲'))
      .toEqual(['归禄忌倒食']);
  });
  it('r4 冲天杀：日寅冲时申+年戌冲月辰双冲', () => {
    expect(ranks([['甲', '戌'], ['庚', '辰'], ['丙', '寅'], ['甲', '申']], '丙'))
      .toEqual(['冲天杀']);
  });
  it('r5 紫暗星：丙日禄巳前一位午+四柱有冲', () => {
    expect(ranks([['丙', '子'], ['壬', '辰'], ['丙', '申'], ['甲', '午']], '丙'))
      .toEqual(['紫暗星']);
  });
  it('r0 反例：无归禄无冲无紫暗→空命中', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '申'], ['壬', '戌']], '甲')).toEqual([]);
  });
  it('w1 引擎接线存续（sfg3）', () => {
    const wire = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(wire).toContain("assessShenfengGe3 } from './bazi_shenfeng_ge3.ts'");
    expect(wire).toContain('const sfg3 = assessShenfengGe3');
  });
  it('w2 台账 B2175（七百三十）落账', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2175（七百三十');
    expect(led).toContain('assessShenfengGe3');
  });
  it('w3 前批 B2173/B2174 存续', () => {
    expect(readFileSync('src/engine/bazi/bazi_shenfeng_ge2.ts', 'utf-8')).toContain('assessShenfengGe2');
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('const sfg2 = assessShenfengGe2');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2174（七百二十九');
  });
});
