/**
 * B2835 — 流年太阳希夷曰剩句族锁（台账六百九十六）
 * 语证锚（《紫微斗数全书》卷三 L233 希夷先生曰，B2817 已做 4 支后的剩句）：
 *   「所樂者，太陰相旺」「若居廟旺，化祿化權，允為貴論」
 *   「加四殺，亦主飽暖，僧道有師號」
 *   「女人廟旺，主旺夫益子，加權祿封贈，加殺主平常」。
 * 全真锚：5/5 支均真实盘命中（1986 丙寅子时太阳@辰旺：太阴相旺+四杀+女命加杀；
 *   1990 庚午丑时太阳@午旺化禄：允为贵论+旺夫益子）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaiyangXiyiSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2835 太阳希夷曰剩句族', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTaiyangXiyiSuppTrigger');
    expect(src).toContain('太阴相旺');
    expect(src).toContain('允为贵论');
    expect(src).toContain('僧道有师号');
    expect(src).toContain('旺夫益子');
    expect(src).toContain('keyYearTags.push(...detectLiunianTaiyangXiyiSuppTrigger(zhi, chart)); // B2835');
  });

  it('锁2：太阴相旺+四杀饱暖+女命加杀平常三注并存——1986 丙寅子时盘太阳@辰旺，戊辰年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTaiyangXiyiSuppTrigger('戊辰', chart);
    expect(tags.some((t) => t.includes('太阴相旺'))).toBe(true);
    expect(tags.some((t) => t.includes('僧道有师号'))).toBe(true);
    expect(tags.some((t) => t.includes('加杀主平常'))).toBe(true);
  });

  it('锁3：庙旺化禄允为贵论+女命旺夫益子——1990 庚午丑时盘太阳@午旺化禄，庚午年', () => {
    const chart = buildChart(1990, 7, 14, '庚', '午', 1);
    const tags = detectLiunianTaiyangXiyiSuppTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('允为贵论'))).toBe(true);
    expect(tags.some((t) => t.includes('旺夫益子'))).toBe(true);
  });

  it('锁4：非太阳流年命宫不产出任何太阳剩句注', () => {
    const chart = buildChart(1990, 7, 14, '庚', '午', 1);
    const tags = detectLiunianTaiyangXiyiSuppTrigger('子', chart);
    expect(tags.length).toBe(0);
  });
});
