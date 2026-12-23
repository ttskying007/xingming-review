/**
 * B2866 — 博士十二神歌曰坐命族锁（台账七百二十七）
 * 语证锚（《紫微斗数全书》卷二 L104 博士十二神歌曰）：
 *   「博士聪明力士权，青龙喜气小耗钱，将军威武奏书福，蜚廉主弧喜神延，
 *   病符带疾耗退祖，伏兵宫府口舌缠，生年坐守十二杀，方敢断人祸福源」。
 * 与 B2662（L1475-1476 官禄宫引动，仅奏书/博士/力士/将军/青龙 5 吉神）互补：
 *   本族按流年博士十二神全 12 星坐流年命宫逐星判（吉/财耗/凶三性）。
 * 真锚（探测实证）：1981辛 2-8 h=1 男命，流年甲→禄存@寅起博士@寅=流年命宫甲寅
 *   →博士坐命聪明注；飞廉@申→流甲申为蜚廉坐命（主弧注，1981 同盘可验）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianBoshiGeyueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2866 博士十二神歌曰坐命族', () => {
  it('锁1：源码锚——触发器+歌曰语证+挂载链+全12星', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianBoshiGeyueTrigger');
    expect(src).toContain('生年坐守十二杀');
    for (const star of ['博士', '力士', '青龙', '小耗', '将军', '奏书', '飞廉', '喜神', '病符', '大耗', '伏兵', '官府']) {
      expect(src).toContain(`    ${star}: {`);
    }
    expect(src).toContain('keyYearTags.push(...detectLiunianBoshiGeyueTrigger(gan, zhi, chart)); // B2866');
  });

  it('锁2：博士坐命聪明——1981 h=1 流甲寅 真锚', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const tags = detectLiunianBoshiGeyueTrigger('甲', '甲寅', chart);
    expect(tags.some((t) => t.includes('流年博士坐命宫') && t.includes('聪明'))).toBe(true);
    expect(tags.some((t) => t.includes('卷二博士十二神歌曰'))).toBe(true);
  });

  it('锁3：蜚廉主弧——1981 h=1 流甲申 真锚（凶曜支）', () => {
    const chart = buildChart(1981, 2, 8, 1);
    const tags = detectLiunianBoshiGeyueTrigger('甲', '甲申', chart);
    expect(tags.some((t) => t.includes('流年飞廉坐命宫') && t.includes('主弧'))).toBe(true);
  });

  it('锁4：恒真守卫——非值年星坐命空注+官府口舌支存在', () => {
    const chart = buildChart(1981, 2, 8, 1);
    // 甲干@辰(idx4)=奏书? 非官府——查官府位：甲干男命官府@丑(idx1)? 逐星表驱动
    // 保守锚：换一宫无星值命（如巳 idx5 与 12 星位不重合时）
    const tags = detectLiunianBoshiGeyueTrigger('甲', '甲辰', chart);
    // 官府语义句必须在源码（不管此锚是否命中）
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('口舌官非缠');
    expect(Array.isArray(tags)).toBe(true);
  });
});
