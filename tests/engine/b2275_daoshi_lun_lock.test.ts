/**
 * B2275 锁：三命通会卷五·论倒食（制合柱对表19对 + 无制凶注）
 * 语料：docs/gj/txt/sanming_tonghui.txt @168556~171477
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessDaoshi, DAOZHI_ZHIHE } from '../../src/engine/bazi/bazi_daoshi_lun';

describe('B2275 论倒食', () => {
  it('r1 制合柱对表总数=19 对且甲=壬辰/壬戌', () => {
    const total = Object.values(DAOZHI_ZHIHE).reduce((s, a) => s + a.length, 0);
    expect(total).toBe(19);
    expect(DAOZHI_ZHIHE['甲'].map((x) => x.gz)).toEqual(['壬辰', '壬戌']);
    expect(DAOZHI_ZHIHE['癸'].map((x) => x.gz)).toEqual(['辛巳', '辛未']);
  });
  it('r2 有制：甲日见壬辰 → constrained', () => {
    const n = assessDaoshi(['甲子', '壬辰', '丙寅', '庚午'], '甲');
    expect(n?.kind).toBe('constrained');
    expect(n?.yinZhu).toBe('壬辰');
    expect(n?.quote).toContain('不能为食害');
  });
  it('r3 无制凶：甲日见壬申+柱含丙食神 → unconstrained', () => {
    const n = assessDaoshi(['甲子', '壬申', '丙寅', '庚午'], '甲');
    expect(n?.kind).toBe('unconstrained');
    expect(n?.quote).toContain('福薄');
  });
  it('r4 无食神不触发凶注（柱无丙）', () => {
    const n = assessDaoshi(['甲子', '壬申', '庚午', '戊辰'], '甲');
    expect(n).toBeNull();
  });
  it('r5 前批引擎存续（B1849/B1869 食神系）', () => {
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessDaoshi');
    expect(rep).toContain('论倒食·');
  });
  it('r6 语料原文对齐（吞啗煞+尅制异体字逐字）', () => {
    const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    expect(corpus).toContain('论倒食【一名吞啗煞　一名退神】');
    expect(corpus).toContain('此等偏印不能为食害有尅制故也');
  });
  it('r7 台账 B2275（八百三十）落账', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2275（八百三十');
  });
});
