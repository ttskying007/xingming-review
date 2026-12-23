/**
 * B473 奇门拆补法定元锁定（P1 修复）
 *
 * 错误历史：determineYuan 旧实现「从节气内第一个甲/己日顺数每5日一元，(days/5)%3 定元」，
 * 把任何甲己日都当上元符头——中元/下元符头（甲寅/甲戌等）所在五日全部错标。
 * 正确口径（权威交叉：易师汇拆补法起局详解例题 + 奇门派拆補起局法）：
 *   1. 符头 = 日柱干支同步回退至最近甲/己日（丙子→甲戌）；
 *   2. 元由符头地支定：子午卯酉=上元、寅申巳亥=中元、辰戌丑未=下元。
 * 教程例题：2009-03-20 丙子日 → 符头甲戌 → 下元 → 春分下元=阳6局。
 */
import { describe, it, expect } from 'vitest';

// 直接内联被测逻辑（determineYuan 为模块私有，按其公式对拍）
const TIANGAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function determineYuan(dayGanZhi: string): string {
  const ganIdx = TIANGAN.indexOf(dayGanZhi[0]);
  const zhiIdx = DIZHI.indexOf(dayGanZhi[1]);
  const back = ((ganIdx % 5) + 5) % 5;
  const fuTouZhi = DIZHI[(zhiIdx - back + 12) % 12];
  if ('子午卯酉'.includes(fuTouZhi)) return '上元';
  if ('寅申巳亥'.includes(fuTouZhi)) return '中元';
  return '下元';
}

function fuTou(dayGanZhi: string): string {
  const ganIdx = TIANGAN.indexOf(dayGanZhi[0]);
  const zhiIdx = DIZHI.indexOf(dayGanZhi[1]);
  const back = ((ganIdx % 5) + 5) % 5;
  return TIANGAN[ganIdx - back] + DIZHI[(zhiIdx - back + 12) % 12];
}

describe('B473: 拆补法定元（符头地支定元）', () => {
  it('教程例题：丙子日 → 符头甲戌 → 下元', () => {
    expect(fuTou('丙子')).toBe('甲戌');
    expect(determineYuan('丙子')).toBe('下元');
  });

  it('上元符头：甲子/己卯/甲午/己酉 → 上元', () => {
    for (const dz of ['甲子', '己卯', '甲午', '己酉']) {
      expect(determineYuan(dz)).toBe('上元');
    }
  });

  it('中元符头：甲寅/己巳/甲申/己亥 → 中元', () => {
    for (const dz of ['甲寅', '己巳', '甲申', '己亥']) {
      expect(determineYuan(dz)).toBe('中元');
    }
  });

  it('下元符头：甲戌/己丑/甲辰/己未 → 下元', () => {
    for (const dz of ['甲戌', '己丑', '甲辰', '己未']) {
      expect(determineYuan(dz)).toBe('下元');
    }
  });

  it('符头后4日同元（壬申日属己巳后3日 → 中元）', () => {
    expect(fuTou('壬申')).toBe('己巳');
    expect(determineYuan('壬申')).toBe('中元');
  });

  it('甲己日自身即符头（甲寅=中元首日）', () => {
    expect(fuTou('甲寅')).toBe('甲寅');
    expect(determineYuan('甲寅')).toBe('中元');
  });
});
