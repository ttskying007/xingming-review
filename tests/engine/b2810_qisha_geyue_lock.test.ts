/**
 * B2810 — 流年七杀歌曰锁（台账六百七十一）
 * 语证锚（《紫微斗数全书》卷三 L282-283 七杀歌曰）：
 *   「七殺寅申子午宮，四夷拱手服英雄，魁鉞左右文昌會，權祿名高食萬鍾」
 *   「殺居陷地不堪言，凶禍猶如抱虎眠，若是殺強無制伏，少年惡死到黃泉」。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianQishaGeYueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2810 七杀歌曰族', () => {
  it('锁1：源码锚——触发器+两句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianQishaGeYueTrigger');
    expect(src).toContain('四夷拱手服英雄');
    expect(src).toContain('权禄名高食万钟');
    expect(src).toContain('抱虎眠');
    expect(src).toContain('keyYearTags.push(...detectLiunianQishaGeYueTrigger(zhi, chart)); // B2810');
  });

  it('锁2：入庙四夷拱手——1975 乙卯巳时盘七杀@申，壬申年庙注', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 5);
    const tags = detectLiunianQishaGeYueTrigger('壬申', chart);
    expect(tags.some((t) => t.includes('四夷拱手'))).toBe(true);
  });

  it('锁3：贵人会权禄万钟——1986 丙寅子时盘武曲七杀左辅@卯，丁卯年制注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianQishaGeYueTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('权禄名高食万钟'))).toBe(true);
  });

  it('锁4：陷地抱虎眠——1986 丙寅巳时盘七杀@辰无制，戊辰年凶注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    const tags = detectLiunianQishaGeYueTrigger('戊辰', chart);
    expect(tags.some((t) => t.includes('抱虎眠'))).toBe(true);
  });

  it('锁5：分支互斥/并存语义——庙+贵人可双注（壬申年七杀@申带左辅天钺→庙注+制注齐出）；陷+无制仅凶注', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 5);
    const tags = detectLiunianQishaGeYueTrigger('壬申', chart);
    expect(tags.some((t) => t.includes('四夷拱手'))).toBe(true);
    expect(tags.some((t) => t.includes('万钟'))).toBe(true);
    const chart2 = buildChart(1986, 2, 8, '丙', '寅', 5);
    const tags2 = detectLiunianQishaGeYueTrigger('戊辰', chart2);
    expect(tags2.some((t) => t.includes('四夷拱手'))).toBe(false);
    expect(tags2.some((t) => t.includes('万钟'))).toBe(false);
  });
});
