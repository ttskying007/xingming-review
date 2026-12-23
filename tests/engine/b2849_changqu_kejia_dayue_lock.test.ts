/**
 * B2849 — 问流年昌曲答曰族锁（台账七百十）
 * 语证锚（《紫微斗数全书》卷三 L296 问流年昌曲答曰）：「命逢流年昌曲，为科名科甲」
 *   「三合拱照太阳，又照流年禄」「逢魁钺、左右、台座、日月、科权禄马三方拱照，决然高中
 *   无疑」「二星在巳酉得地，不富即贵，只是不能耐久」。B2804/B2805 已做昌曲坐守视角、
 *   B2837 文昌歌曰，本批补流年答曰 4 支。
 * 全真锚：4/4 支均真实盘命中（1986 丙寅盘子时流年辰→科名科甲+决然高中/流年戌→拱照太阳禄/
 *   丑时流年巳→不能耐久）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianChangquKejiaDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2849 问流年昌曲答曰族', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianChangquKejiaDayueTrigger');
    expect(src).toContain('为科名科甲');
    expect(src).toContain('三合拱照太阳又照流年禄');
    expect(src).toContain('决然高中无疑');
    expect(src).toContain('不富即贵只是不能耐久');
    expect(src).toContain('keyYearTags.push(...detectLiunianChangquKejiaDayueTrigger(zhi, chart)); // B2849');
  });

  it('锁2：科名科甲+决然高中——1986 丙寅盘子时流年辰（昌曲坐守+吉曜拱照）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianChangquKejiaDayueTrigger('辰', chart);
    expect(tags.some((t) => t.includes('科名科甲'))).toBe(true);
    expect(tags.some((t) => t.includes('决然高中'))).toBe(true);
  });

  it('锁3：三合拱照太阳又照流年禄——1986 流年戌', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianChangquKejiaDayueTrigger('戌', chart).some((t) => t.includes('拱照太阳又照流年禄'))).toBe(true);
  });

  it('锁4：巳酉得地不能耐久——1986 丑时流年巳', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 1);
    expect(detectLiunianChangquKejiaDayueTrigger('巳', chart).some((t) => t.includes('不能耐久'))).toBe(true);
  });
});
