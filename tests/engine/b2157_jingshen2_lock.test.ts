/**
 * B2157 锁：三命通会·惊神论批二（4 判据·神煞结构域简化）
 * 语证：@459689~@460438；引语逐字含异体（葢/徳）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJingshen2 } from '../../src/engine/bazi/bazi_jingshen_2.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessJingshen2(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2157 惊神论批二锁', () => {
  it('1.1 语证逐字（4 引语含异体）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('孤辰值华葢道士僧尼')).toBe(true);
    expect(src.includes('天乙一字遇长生利名兼享')).toBe(true);
    expect(src.includes('驿马临刑带禄为牙致富')).toBe(true);
    expect(src.includes('日贵日徳逢冲战此命危亡可立防')).toBe(true);
  });
  it('1.2 台账 B2157（七百一十二）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2157（七百一十二');
    expect(led).toContain('assessJingshen2');
    expect(led).toContain('神煞结构域简化');
  });
  it('1.3 正例 4（共振避让版）', () => {
    expect(ranks([['甲', '子'], ['丙', '寅'], ['戊', '辰'], ['庚', '午']], '戊')).toEqual(['孤辰华盖']);
    expect(ranks([['甲', '戌'], ['丙', '寅'], ['戊', '戌'], ['己', '丑']], '戊')).toEqual(['天乙长生']);
    expect(ranks([['甲', '子'], ['丙', '寅'], ['戊', '子'], ['丁', '巳']], '戊')).toEqual(['驿马临刑']);
    expect(ranks([['辛', '丑'], ['辛', '卯'], ['癸', '卯'], ['辛', '酉']], '癸')).toEqual(['日贵逢冲']);
  });
  it('1.4 反例空命中+summary', () => {
    expect(ranks([['丙', '寅'], ['丁', '卯'], ['甲', '午'], ['丙', '子']], '甲')).toEqual([]);
    const r = assessJingshen2(mk([['丙', '寅'], ['丁', '卯'], ['甲', '午'], ['丙', '子']] as any), '甲');
    expect(r.summary).toBeNull();
    const r2 = assessJingshen2(mk([['甲', '子'], ['丙', '寅'], ['戊', '子'], ['丁', '巳']] as any), '戊');
    expect(r2.summary).toContain('惊神论批二');
  });
  it('1.5 接线 jsh2+短路 <4 柱', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessJingshen2 } from './bazi_jingshen_2.ts'");
    expect(src).toContain('B2157 惊神论批二（神煞结构域简化）');
    expect(src).toContain('惊神论·${js2.rank}');
    expect(assessJingshen2(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
});
