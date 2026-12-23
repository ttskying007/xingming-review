/**
 * B454 披麻起例对拍（错误修复 + 锁定）
 *
 * 错误历史：x034 custom:pima 曾为「年支+2」（子年见寅），对不上任何主流口径。
 * 正确起例：年支后三位（子年见酉、丑年见戌、寅年见亥…）——
 *   ① 易卦网《八字带披麻是什么意思 八字披麻的查法》
 *      https://www.fyqyw.com/view/267024：「子年见酉，丑年见戌，寅年见亥，卯年见子，
 *      辰年见丑，巳年见寅，午年见卯，未年见辰，申年见巳，酉年见午，戌年见未，亥年见申」
 *   ② 华易网《四柱八字披麻的意思是什么》
 *      https://www.k366.com/bazi/38575.htm：披麻星表「子丑寅卯…→酉戌亥子…」全表一致，
 *      并言「年支或者日支后三位」（本实现保守取年支基准）。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';

function input(yz: string, pz: string): ShenshaCalcInput {
  return { yearGan: '甲', yearZhi: yz, monthGan: '丙', monthZhi: '寅', dayGan: '甲', dayZhi: '午', hourGan: '甲', hourZhi: pz };
}

describe('B454: 披麻起例（年支后三位）', () => {
  const cases: [string, string, string][] = [
    ['子', '酉', '子年见酉'],
    ['丑', '戌', '丑年见戌'],
    ['寅', '亥', '寅年见亥'],
    ['卯', '子', '卯年见子'],
    ['午', '卯', '午年见卯'],
    ['亥', '申', '亥年见申'],
  ];
  for (const [yz, pz, label] of cases) {
    it(label, () => {
      // 命中位放时柱（月支寅/日支午为背景，确保非背景干扰）
      const r = calcShensha(input(yz, pz));
      const hit = r.find((x) => x.id === 'x034');
      expect(hit, label).toBeTruthy();
    });
  }

  it('旧错误口径不复现：子年见寅不命中披麻', () => {
    const r = calcShensha(input('子', '寅'));
    expect(r.find((x) => x.id === 'x034')).toBeFalsy();
  });

  it('非后三位支不命中：子年见丑不命中', () => {
    const r = calcShensha(input('子', '丑'));
    expect(r.find((x) => x.id === 'x034')).toBeFalsy();
  });
});
