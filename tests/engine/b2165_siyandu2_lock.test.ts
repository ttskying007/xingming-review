/**
 * B2165 锁：三命通会·四言独歩批二（5 判据·结构域）
 * 语证：@462550~ 段；引语逐字含全角空格与异体「徳」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessSiyandu2 } from '../../src/engine/bazi/bazi_siyandu2.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessSiyandu2(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2165 四言独歩批二锁', () => {
  it('1.1 语证逐字（4 引语含全角空格）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('印绶比肩　喜行财乡　印绶无比　忌见财伤')).toBe(true);
    expect(src.includes('伤官七煞　反助为权')).toBe(true);
    expect(src.includes('八月官星　大忌卯丁　卯丁尅破　有情无情')).toBe(true);
    expect(src.includes('日徳金神　月逢土旺')).toBe(true);
  });
  it('1.2 台账 B2165（七百二十）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2165（七百二十');
    expect(led).toContain('assessSiyandu2');
    expect(led).toContain('四言独歩批二');
  });
  it('1.3 正例 5', () => {
    expect(ranks([['癸', '未'], ['戊', '辰'], ['甲', '午'], ['庚', '午']], '甲')).toEqual(['印绶无比忌财']);
    expect(ranks([['癸', '未'], ['甲', '辰'], ['甲', '申'], ['丙', '子']], '甲')).toEqual(['印绶比肩']);
    expect(ranks([['壬', '申'], ['丁', '丑'], ['甲', '申'], ['庚', '酉']], '甲')).toEqual(['伤官七煞']);
    expect(ranks([['辛', '卯'], ['丁', '酉'], ['甲', '申'], ['丙', '子']], '甲')).toEqual(['八月官星忌卯丁']);
    expect(ranks([['壬', '戌'], ['戊', '辰'], ['丙', '辰'], ['癸', '酉']], '丙')).toEqual(['日德金神']);
  });
  it('1.4 反例空命中+summary+短路', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '申']], '甲')).toEqual([]);
    expect(assessSiyandu2(mk([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '申']] as any), '甲').summary).toBeNull();
    expect(assessSiyandu2(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
  it('1.5 接线 syd2 存续', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessSiyandu2 } from './bazi_siyandu2.ts'");
    expect(src).toContain('const syd2 = assessSiyandu2');
    expect(src).toContain('四言独歩·${yd2.rank}');
  });
});
