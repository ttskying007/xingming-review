/**
 * B453 天医起例对拍（错误修复 + 锁定）
 *
 * 错误历史：j021 method 曾为 `offset:8:month`（月支+8，寅月→戌），对不上任何主流口径。
 * 正确起例：天医=月支后一位（寅月见丑、卯月见寅、…），网络三源歌诀一致
 * （阐微堂/八字派/易卦网「正月生见丑，二月生见寅，三月生见卯…十二月生见子」，
 * 与《三命通会》通行文本「月支后一辰」同）。另存在「正月起辰顺行」异派（星平会海系），
 * 本实现取月支后一位为主流口径，异派登记台账。
 */
import { describe, it, expect } from 'vitest';
import { calcShensha, type ShenshaCalcInput } from '../../src/engine/bazi/shensha_calc';

function input(mz: string, dz: string): ShenshaCalcInput {
  return { yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: mz, dayGan: '甲', dayZhi: dz, hourGan: '甲', hourZhi: '子' };
}

describe('B453: 天医起例（月支后一位）', () => {
  const cases: [string, string, string][] = [
    // [月支, 日支, 说明]
    ['寅', '丑', '正月（寅）见丑'],
    ['卯', '寅', '二月（卯）见寅'],
    ['辰', '卯', '三月（辰）见卯'],
    ['未', '午', '六月（未）见午'],
    ['丑', '子', '十二月（丑）见子'],
  ];
  for (const [mz, dz, label] of cases) {
    it(label, () => {
      const r = calcShensha(input(mz, dz));
      const hit = r.find((x) => x.id === 'j021');
      expect(hit, label).toBeTruthy();
      expect(hit!.trigger.length).toBeGreaterThan(0);
    });
  }

  it('旧错误口径不复现：寅月见戌不命中天医', () => {
    const r = calcShensha(input('寅', '戌'));
    const hit = r.find((x) => x.id === 'j021');
    expect(hit).toBeFalsy();
  });
});
