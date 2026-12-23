/**
 * B2161 锁：三命通会·搜髓歌批一（4 判据·结构域）
 * 语证：@461380~462600；引语逐字。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessSousuiGe1 } from '../../src/engine/bazi/bazi_sousui_ge1.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessSousuiGe1(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2161 搜髓歌批一锁', () => {
  it('1.1 语证逐字（4 引语）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('日时对冲妻子屯')).toBe(true);
    expect(src.includes('男子枭食重重见身弱多应痨病随')).toBe(true);
    expect(src.includes('若是财星坐驿马妻贤无处不悠悠')).toBe(true);
    expect(src.includes('财星入库主聚财谨守资财不做人')).toBe(true);
  });
  it('1.2 台账 B2161（七百一十六）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2161（七百一十六');
    expect(led).toContain('assessSousuiGe1');
    expect(led).toContain('搜髓歌批一');
  });
  it('1.3 正例 4', () => {
    expect(ranks([['戊', '午'], ['丙', '辰'], ['甲', '午'], ['庚', '子']], '甲')).toEqual(['日时对冲']);
    expect(ranks([['丙', '戌'], ['壬', '寅'], ['甲', '子'], ['庚', '戌']], '甲')).toEqual(['枭食重见']);
    expect(ranks([['丙', '戌'], ['戊', '申'], ['甲', '子'], ['庚', '戌']], '甲')).toEqual(['财坐驿马']);
    expect(ranks([['己', '未'], ['癸', '酉'], ['甲', '申'], ['庚', '午']], '甲')).toEqual(['财星入库']);
  });
  it('1.4 反例空命中+summary+短路', () => {
    expect(ranks([['戊', '午'], ['壬', '辰'], ['甲', '申'], ['壬', '申']], '甲')).toEqual([]);
    expect(assessSousuiGe1(mk([['戊', '午'], ['壬', '辰'], ['甲', '申'], ['壬', '申']] as any), '甲').summary).toBeNull();
    expect(assessSousuiGe1(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
  it('1.5 接线 ssg1 存续', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessSousuiGe1 } from './bazi_sousui_ge1.ts'");
    expect(src).toContain('const ssg1 = assessSousuiGe1');
    expect(src).toContain('搜髄歌·${sg1.rank}');
  });
});
