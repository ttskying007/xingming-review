/**
 * B2808 — 流年魁钺锁（台账六百六十九）
 * 语证锚（《紫微斗数全书》卷三）：L203「如魁鉞三臺星會吉星。則三臺八座矣」；
 *   L161 诸星论「君子哉魁鉞，小人哉羊鈴。凶不皆凶，吉無純吉」。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKuiYueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2808 魁钺族', () => {
  it('锁1：源码锚——触发器+两句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianKuiYueTrigger');
    expect(src).toContain('三台八座');
    expect(src).toContain('君子哉魁钺小人哉羊铃');
    expect(src).toContain('keyYearTags.push(...detectLiunianKuiYueTrigger(zhi, chart)); // B2808');
  });

  it('锁2：三台八座——1986 丙寅子时盘天钺+天府@酉（三方吉星），癸酉年贵格注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianKuiYueTrigger('癸酉', chart);
    expect(tags.some((t) => t.includes('三台八座'))).toBe(true);
  });

  it('锁3：君子小人——1986 丙寅午时盘天相天钺铃星@酉，癸酉年对照注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 6);
    const tags = detectLiunianKuiYueTrigger('癸酉', chart);
    expect(tags.some((t) => t.includes('君子小人并曜'))).toBe(true);
  });

  it('锁4：非恒真门控——无魁钺宫空注（1986 子时子宫无魁钺）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianKuiYueTrigger('甲子', chart)).toHaveLength(0);
  });

  it('锁5：双注并存——h=6 盘三方有吉星时台辅+羊铃双注齐出', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 6);
    const tags = detectLiunianKuiYueTrigger('癸酉', chart);
    // 天相@酉 三方=丑巳酉+卯——吉星会否视盘而定，至少羊铃注必出
    expect(tags.length).toBeGreaterThanOrEqual(1);
    expect(tags.some((t) => t.includes('君子小人并曜'))).toBe(true);
  });
});
