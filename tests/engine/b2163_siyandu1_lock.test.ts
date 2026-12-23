/**
 * B2163 锁：三命通会·四言独歩批一（4 判据·结构域）
 * 语证：@462100~ 段；引语逐字含全角空格。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessSiyandu1 } from '../../src/engine/bazi/bazi_siyandu1.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessSiyandu1(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2163 四言独歩批一锁', () => {
  it('1.1 语证逐字（4 引语含全角空格）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('天元一气　地物相同　人命得此　位列三公')).toBe(true);
    expect(src.includes('先财后印　反成其福　先印后财　反成其辱')).toBe(true);
    expect(src.includes('时上偏财　怕逢兄弟')).toBe(true);
    expect(src.includes('伤官用财　无官有子　伤官无财　子宫有死')).toBe(true);
  });
  it('1.2 台账 B2163（七百一十八）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2163（七百一十八');
    expect(led).toContain('assessSiyandu1');
    expect(led).toContain('四言独歩批一');
  });
  it('1.3 正例 4', () => {
    expect(ranks([['甲', '戌'], ['甲', '戌'], ['甲', '戌'], ['甲', '戌']], '甲')).toEqual(['天元一气']);
    expect(ranks([['戊', '午'], ['癸', '酉'], ['甲', '申'], ['庚', '午']], '甲')).toEqual(['先财后印']);
    expect(ranks([['壬', '申'], ['戊', '申'], ['甲', '子'], ['庚', '午']], '甲')).toEqual(['先印后财']);
    expect(ranks([['丁', '卯'], ['戊', '辰'], ['甲', '子'], ['庚', '午']], '甲')).toEqual(['伤官用财']);
  });
  it('1.4 伤官无财正例+反例空命中+summary+短路', () => {
    expect(ranks([['丁', '卯'], ['壬', '申'], ['甲', '子'], ['庚', '午']], '甲')).toEqual(['伤官无财']);
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '申']], '甲')).toEqual([]);
    expect(assessSiyandu1(mk([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '申']] as any), '甲').summary).toBeNull();
    expect(assessSiyandu1(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
  it('1.5 接线 syd1 存续', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessSiyandu1 } from './bazi_siyandu1.ts'");
    expect(src).toContain('const syd1 = assessSiyandu1');
    expect(src).toContain('四言独歩·${yd1.rank}');
  });
});
