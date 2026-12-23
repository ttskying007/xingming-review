/**
 * B2155 锁：三命通会·惊神论批一（8 判据·阴阳干/十神结构域）
 * 语证：@459689~@460438；引语逐字含异体（隂/刼）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJingshen1 } from '../../src/engine/bazi/bazi_jingshen_1.ts';
import { shiShen } from '../../src/engine/bazi/bazi_jingfang_1.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessJingshen1(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2155 惊神论批一锁', () => {
  it('1.1 语证逐字（8 引语含异体）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('男少女多只为隂神太重')).toBe(true);
    expect(src.includes('男多女少定是纯阳有托')).toBe(true);
    expect(src.includes('官遇亡刼兼七煞当为武将')).toBe(true);
    expect(src.includes('衣食丰盈乃是财星无尅破')).toBe(true);
    expect(src.includes('戊午戊午贵因化刃生身')).toBe(true);
    expect(src.includes('日逢刃煞妻必产亡')).toBe(true);
    expect(src.includes('禄多则活计难停')).toBe(true);
    expect(src.includes('悭吝者正官正财')).toBe(true);
  });
  it('1.2 台账 B2155（七百一十）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2155（七百一十');
    expect(led).toContain('assessJingshen1');
    expect(led).toContain('篇名归属诚实注记');
  });
  it('1.3 正例 8（含共振双命中）', () => {
    expect(ranks([['乙', '巳'], ['丁', '丑'], ['己', '卯'], ['辛', '巳']], '己')).toEqual(['隂神太重']);
    expect(ranks([['甲', '戌'], ['丙', '辰'], ['戊', '申'], ['庚', '午']], '戊')).toEqual(['纯阳有托']);
    expect(ranks([['己', '巳'], ['甲', '戌'], ['戊', '申'], ['戊', '午']], '戊')).toEqual(['武将']);
    expect(ranks([['丁', '巳'], ['戊', '丑'], ['甲', '辰'], ['丁', '丑']], '甲')).toEqual(['衣食丰盈']);
    expect(ranks([['丙', '戌'], ['戊', '午'], ['戊', '午'], ['戊', '午']], '戊')).toEqual(['纯阳有托', '戊午戊午']);
    expect(ranks([['丁', '巳'], ['庚', '丑'], ['甲', '卯'], ['丙', '丑']], '甲')).toEqual(['日逢刃煞']);
    expect(ranks([['丁', '巳'], ['丁', '巳'], ['戊', '申'], ['戊', '午']], '戊')).toEqual(['禄多']);
    expect(ranks([['壬', '戌'], ['辛', '酉'], ['甲', '午'], ['己', '巳']], '甲')).toEqual(['衣食丰盈', '悭吝']);
  });
  it('1.4 反例空命中+summary', () => {
    expect(ranks([['丙', '寅'], ['丁', '卯'], ['甲', '午'], ['丙', '子']], '甲')).toEqual([]);
    const r = assessJingshen1(mk([['丙', '寅'], ['丁', '卯'], ['甲', '午'], ['丙', '子']] as any), '甲');
    expect(r.summary).toBeNull();
    const r2 = assessJingshen1(mk([['乙', '巳'], ['丁', '丑'], ['己', '卯'], ['辛', '巳']] as any), '己');
    expect(r2.summary).toContain('惊神论批一');
  });
  it('1.5 接线 jsv1+短路 <4 柱', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessJingshen1 } from './bazi_jingshen_1.ts'");
    expect(src).toContain('B2155 惊神论批一（阴阳干/十神结构域）');
    expect(src).toContain('惊神论·${js1.rank}');
    expect(assessJingshen1(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
  it('1.6 shiShen 复用存续', () => {
    expect(shiShen('戊', '己')).toBe('劫财');
    expect(shiShen('戊', '甲')).toBe('七煞');
  });
});
