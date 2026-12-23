/**
 * B463 流年命宫太岁法锁定（P0 修复）
 *
 * 错误历史：calcLiunianMingGong 旧公式「本命命宫 + 流年支索引 - 生年支索引」系把命宫
 * 虚拟为生年支宫的错位法——一般情形（命宫 ≠ 生年支宫）永不等于太岁宫。
 * 正确口径（权威交叉）：《紫微斗数全书》流年批法通行口径 + 流年教学全表
 * 「太岁（当年地支）所在的宫位会成为流年命宫：子年子宫、丑年丑宫…亥年亥宫」，
 * 即流年命宫 = 流年太岁支所坐之宫，与本命命宫位置无关。
 */
import { describe, it, expect } from 'vitest';
import { calcLiunianMingGong } from '../../src/engine/ziwei/ziwei_transit';

const DIZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

function mkChart(mingGong: number, yearGanzhi: string): any {
  return {
    mingGong,
    yearGanzhi,
    birthYearZhiIndex: DIZHI.indexOf(yearGanzhi[1]),
    palaces: DIZHI.map((d, i) => ({
      index: i, dizhi: d, name: '', mainStars: [], auxStars: [],
      shaStars: [], miscStars: [], sihua: [], brightness: '',
    })),
  };
}

describe('B463: 流年命宫=太岁支所坐宫', () => {
  const chart = mkChart(2, '甲子');
  const cases: Array<[string, string]> = [
    ['午', '丙午流年→午宫'],
    ['子', '甲子流年→子宫'],
    ['丑', '乙丑流年→丑宫'],
    ['辰', '甲辰流年→辰宫'],
    ['亥', '癸亥流年→亥宫'],
  ];
  for (const [lz, label] of cases) {
    it(label, () => {
      const r = calcLiunianMingGong(chart, '丙', lz);
      expect(r.mingGong).toBe(DIZHI.indexOf(lz));
    });
  }

  it('结果与本命命宫位置无关', () => {
    const chart2 = mkChart(7, '甲子');
    expect(calcLiunianMingGong(chart2, '丙', '午').mingGong).toBe(6);
    expect(calcLiunianMingGong(chart2, '丙', '午').mingGong)
      .toBe(calcLiunianMingGong(chart, '丙', '午').mingGong);
  });

  it('旧错位公式不复现（负例：旧公式给出 mingGong+偏移）', () => {
    // 旧公式在 chart(命宫2,生年子) 流年午 会给 8（申），修复后必须为 6（午）
    const r = calcLiunianMingGong(chart, '丙', '午');
    expect(r.mingGong).not.toBe(8);
  });
});
