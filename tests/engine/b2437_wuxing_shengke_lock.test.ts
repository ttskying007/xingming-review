/** B2437 锁：渊海五行生剋赋 7 判 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessWuxingShengke } from '../../src/engine/bazi/bazi_wuxing_shengke_fu.ts';

const mk = (s: string) => s.split(',').map((x) => ({ gan: x[0], zhi: x[1] }));
const verses = (s: string) => assessWuxingShengke(mk(s)).map((n) => n.verse);

describe('B2435 五行生剋赋', () => {
  it('庚日水8→水多金沉', () => { expect(verses('壬子,壬子,庚子,壬子')).toEqual(['水多金沉']); });
  it('乙日火7→火旺木焚', () => { expect(verses('丙午,丙午,乙未,丙午')).toEqual(['火旺木焚']); });
  it('甲日金8→魂归西兑', () => { expect(verses('庚申,辛酉,甲申,辛酉')).toEqual(['魂归西兑']); });
  it('丙日土8→土多火埋', () => { expect(verses('戊戌,己未,丙戌,己未')).toEqual(['土多火埋']); });
  it('庚日火5→气散南离', () => { expect(verses('丙午,丁巳,庚午,戊戌')).toEqual(['气散南离']); });
  it('引语唯一性 7/7（反化用长锚）', () => {
    const t = readFileSync('docs/gj/txt/yuanhai_ziping.txt', 'utf-8');
    const qs = ['北金恋水而沉形（水多金沉）', '南木飞灰而脱体（火旺木焚）', '东水旺木以枯源（木盛水缩）', '西土实金而虚己（金多土变）', '火因土晦皆太过（土多火埋）', '甲乙遇金强，魂归西兑', '庚辛逢火旺，气散南离'];
    for (const q of qs) expect(t.split(q).length - 1).toBe(1);
  });
  it('接线 comprehensive_report 存在', () => {
    expect(readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8')).toContain('assessWuxingShengke');
  });
  it('台账含 B2437 条目', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2437（九百九十二');
  });
});
