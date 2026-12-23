/**
 * B2169 锁：三命通会·五言独歩批一（5 判据·结构域）
 * 语证：@464400~ 段；引语逐字含双全角空格与异体「隂」「尅」。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWuyandu1 } from '../../src/engine/bazi/bazi_wuyandu1.ts';

const mk = (gz: string[]) => gz.map((s) => ({ gan: s[0], zhi: s[1] }));
const ranks = (pil: string[][], dg: string) => assessWuyandu1(mk(pil as any), dg).hits.map((h) => h.rank);
const S = 'docs/gj/txt/sanming_tonghui.txt';

describe('B2169 五言独歩批一锁', () => {
  it('1.1 语证逐字（5 引语含全角空格）', () => {
    const src = readFileSync(S, 'utf-8');
    expect(src.includes('建禄生提月　　财官喜透天　　不宜身再旺惟喜茂财源')).toBe(true);
    expect(src.includes('甲乙若逢申　　煞印暗相生　　木旺金逢旺冠袍必挂身')).toBe(true);
    expect(src.includes('二子不冲午　　二寅不冲申　　二午不冲子二申不冲寅')).toBe(true);
    expect(src.includes('得一分三格　　财官印绶全　　运中逢尅破一命防黄泉')).toBe(true);
    expect(src.includes('隂日朝阳格　　无根月建辰　　西方还有贵干怕火来侵')).toBe(true);
  });
  it('1.2 台账 B2169（七百二十四）落锁', () => {
    const led = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(led).toContain('B2169（七百二十四');
    expect(led).toContain('assessWuyandu1');
  });
  it('1.3 正例 5', () => {
    expect(ranks([['壬', '子'], ['戊', '寅'], ['甲', '辰'], ['庚', '午']], '甲')).toEqual(['建禄喜财官透天']);
    expect(ranks([['壬', '申'], ['壬', '申'], ['甲', '申'], ['庚', '午']], '甲')).toEqual(['甲乙逢申煞印暗生']);
    expect(ranks([['壬', '子'], ['壬', '子'], ['甲', '辰'], ['庚', '午']], '甲')).toEqual(['二子不冲午']);
    expect(ranks([['壬', '子'], ['戊', '辰'], ['甲', '戌'], ['辛', '未']], '甲')).toEqual(['财官印绶全']);
    expect(ranks([['庚', '辰'], ['丙', '子'], ['辛', '卯'], ['戊', '子']], '辛')).toEqual(['隂日朝阳格']);
  });
  it('1.4 反例空命中+summary+短路', () => {
    expect(ranks([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '戌']], '甲')).toEqual([]);
    expect(assessWuyandu1(mk([['庚', '午'], ['丙', '子'], ['甲', '寅'], ['壬', '戌']] as any), '甲').summary).toBeNull();
    expect(assessWuyandu1(mk([['甲', '子']] as any), '甲').summary).toBeNull();
  });
  it('1.5 接线 wuyd1 存续', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("assessWuyandu1 } from './bazi_wuyandu1.ts'");
    expect(src).toContain('const wuyd1 = assessWuyandu1');
    expect(src).toContain('五言独歩·${wd1.rank}');
  });
});
