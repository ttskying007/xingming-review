/**
 * B2167 锁：三命通会·四言独歩批三（5 判据·结构域·【身弱】段）
 * 语证：@463750~ 段；引语逐字含全角空格与异体「隂」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessSiyandu3 } from '../../src/engine/bazi/bazi_siyandu3.ts';
import { assessSiyandu2 } from '../../src/engine/bazi/bazi_siyandu2.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessSiyandu3(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2167 四言独歩批三锁', () => {
  it('1.1 语证逐字（5 引语含全角空格）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('壬寅壬戌　阳土透出　不混官星　福崇显禄')).toBe(true);
    expect(src.includes('戊寅日主　何愁煞旺　露火成名　水来漂荡')).toBe(true);
    expect(src.includes('庚午日主　支火炎炎　见土取贵　见水为嫌')).toBe(true);
    expect(src.includes('辛酉八月　未时受生　人命遇此　平生多防')).toBe(true);
    expect(src.includes('丁酉隂柔　不愁多水　比肩透露　格中最忌')).toBe(true);
  });
  it('1.2 台账 B2167（七百二十二）落锁+勘误注记', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2167（七百二十二');
    expect(led).toContain('assessSiyandu3');
    expect(led).toContain('勘误注记（B2165 r3）');
  });
  it('1.3 正例 6（庚午两例）', () => {
    expect(ranks([['壬', '子'], ['戊', '申'], ['壬', '寅'], ['辛', '亥']], '壬')).toEqual(['壬寅壬戌阳土透']);
    expect(ranks([['丙', '午'], ['庚', '辰'], ['戊', '寅'], ['壬', '子']], '戊')).toEqual(['戊寅煞印']);
    expect(ranks([['丙', '子'], ['戊', '寅'], ['庚', '午'], ['丙', '戌']], '庚')).toEqual(['庚午见土取贵']);
    expect(ranks([['壬', '申'], ['壬', '寅'], ['庚', '午'], ['丙', '戌']], '庚')).toEqual(['庚午见水为嫌']);
    expect(ranks([['癸', '巳'], ['辛', '酉'], ['辛', '酉'], ['乙', '未']], '辛')).toEqual(['辛酉未时']);
    expect(ranks([['丁', '亥'], ['壬', '寅'], ['丁', '酉'], ['庚', '子']], '丁')).toEqual(['丁酉忌比肩']);
  });
  it('1.4 反例空命中+summary+短路+勘误例', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '申']], '甲')).toEqual([]);
    expect(assessSiyandu3(mk([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '申']] as any), '甲').summary).toBeNull();
    expect(assessSiyandu3(mk([['甲', '子']] as any), '甲').summary).toBeNull();
    expect(assessSiyandu2(mk([['壬', '申'], ['丁', '丑'], ['甲', '申'], ['庚', '戌']] as any), '甲').hits.map((h) => h.rank)).toEqual(['伤官七煞']);
  });
  it('1.5 接线 syd3 存续', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessSiyandu3 } from './bazi_siyandu3.ts'");
    expect(src).toContain('const syd3 = assessSiyandu3');
    expect(src).toContain('四言独歩·${yd3.rank}');
  });
});
