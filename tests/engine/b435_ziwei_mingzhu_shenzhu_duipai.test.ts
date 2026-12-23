/**
 * B435 安命主/安身主诀直证守门
 *
 * 语料锚：《紫微斗数全书》（维基文库本）卷一：
 *   L747 安命主：「贪狼子宫，巨门丑亥宫，禄存寅戌宫，文曲卯酉宫，
 *                廉真申辰宫，武曲巳未宫，破军午宫。」
 *   L750 安身主：「子午人火玲星，丑未人天相星，寅申人天梁星，卯酉人天同星，
 *                辰戌人文昌星，巳亥人天机星。」
 * 引擎：MINGZHU_MAP/SHENZHU_MAP（ziwei_engine.ts L186/L192）。
 * 【版本歧义登记】身主子午位语料作「火玲」（火铃，OCR/版本歧义），通行本及
 * iztro v2.6.1 均作「火星」，维持火星口径不臆改（红线4）。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';

const DZ = '子丑寅卯辰巳午未申酉戌亥';

// 原文口径（地支→星）
const MINGZHU_JUE: Record<string, string> = {
  子: '贪狼', 丑: '巨门', 亥: '巨门', 寅: '禄存', 戌: '禄存',
  卯: '文曲', 酉: '文曲', 辰: '廉贞', 申: '廉贞', 巳: '武曲', 未: '武曲', 午: '破军',
};
const SHENZHU_JUE: Record<string, string> = {
  子: '火星', 午: '火星', 丑: '天相', 未: '天相', 寅: '天梁', 申: '天梁',
  卯: '天同', 酉: '天同', 辰: '文昌', 戌: '文昌', 巳: '天机', 亥: '天机',
};

describe('B435 安命主/安身主诀（《全书》卷一 L747/L750）', () => {
  it('端到端：12 命宫位命主星与诀全合（1990 庚午，扫 12 月定命宫）', () => {
    const seen = new Set<number>();
    for (let month = 1; month <= 12; month++) {
      const chart = calculateZiweiChart({
        lunarYear: 1990, lunarMonth: month, lunarDay: 15, hour: 0,
        yearGan: '庚', yearZhi: '午', gender: 'male',
      } as any);
      const mg = chart.mingGong;
      seen.add(mg);
      const dz = DZ[mg];
      // 命主星应出现在该宫主星或为诀指定星（mingzhuStar 字段直取）
      expect(chart.mingzhuStar, `命宫${dz} 命主`).toBe(MINGZHU_JUE[dz]);
    }
    expect(seen.size).toBe(12); // 子时扫 12 月恰好覆盖 12 宫
  });

  it('端到端：12 年支身主星与诀全合（身主按生年支起）', () => {
    const yearZhis = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (const zhi of yearZhis) {
      const chart = calculateZiweiChart({
        lunarYear: 1984, lunarMonth: 1, lunarDay: 1, hour: 0,
        yearGan: '甲', yearZhi: zhi, gender: 'male',
      } as any);
      expect(chart.shenzhuStar, `年支${zhi} 身主`).toBe(SHENZHU_JUE[zhi]);
    }
  });

  it('原文实例锚：午宫安命命主破军、子宫安命命主贪狼（L748 例子）', () => {
    // 正月午时：命宫=寅-6=申? 不行——直接扫月找命宫午/子
    let foundWu = false, foundZi = false;
    for (let month = 1; month <= 12; month++) {
      for (let hour = 0; hour < 12; hour++) {
        const chart = calculateZiweiChart({
          lunarYear: 1990, lunarMonth: month, lunarDay: 15, hour,
          yearGan: '庚', yearZhi: '午', gender: 'male',
        } as any);
        if (chart.mingGong === 6) { foundWu = true; expect(chart.mingzhuStar).toBe('破军'); }
        if (chart.mingGong === 0) { foundZi = true; expect(chart.mingzhuStar).toBe('贪狼'); }
      }
    }
    expect(foundWu).toBe(true);
    expect(foundZi).toBe(true);
  });
});
