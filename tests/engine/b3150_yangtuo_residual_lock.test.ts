/**
 * B3150 — 擎羊/陀罗答曰族残余 4 支补装锁
 * 语证：《紫微斗数全书》卷一 问擎羊星所主若何·希夷先生答曰（wikisource @14999）——
 *   「六甲六庚生人，必有凶祸。纵富贵不久亦不善终」「女人入庙加吉上局，杀耗冲破多主刑克
 *   下局」；问陀罗星所主若何·希夷先生答曰（@15159）——「居疾厄，暗疾缠绵」「辰戌丑未
 *   生人为福」。B2856 已装 9 支，本批补 4 支。
 * 判据：①a 年干甲/庚（chart.yearGanzhi）；①b 女命+擎羊守命/三方+庙陷与吉杀对偶；
 *   ②a 陀罗宫名=疾厄；②b 年支辰戌丑未（chart.birthYearZhiIndex）。
 * 诚实登记不装 3 句：北方生人为福四墓生人不忌（祖籍域无输入源）/九流工艺人辛勤（行业域
 *   无输入源）/陷地加杀二姓延生（陷宫术语口径未定）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianYangtuoDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B3150 擎羊陀罗答曰残余族', () => {
  it('锁1：源码锚——4 支语证句+诚实登记 3 句', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('六甲六庚生人必有凶祸，纵富贵不久亦不善终之戒');
    expect(src).toContain('女人入庙加吉上局）');
    expect(src).toContain('杀耗冲破多主刑克下局）');
    expect(src).toContain('居疾厄暗疾缠绵）');
    expect(src).toContain('辰戌丑未生人为福）');
    expect(src).toContain('B3150 补残余 4 支');
  });

  it('锁2：真盘命中——1984 甲子盘年干甲六甲六庚@子(hour0)', () => {
    const chart = buildChart(1984, 3, 5, '甲', '子', 0);
    const tags = detectLiunianYangtuoDayueTrigger('子', chart);
    expect(tags.some((t) => t.includes('六甲六庚'))).toBe(true);
  });

  it('锁3：真盘命中——1986 丙寅女命@午(hour8)杀耗冲破刑克下局', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 8, 'female');
    const tags = detectLiunianYangtuoDayueTrigger('午', chart);
    expect(tags.some((t) => t.includes('刑克下局'))).toBe(true);
  });

  it('锁4：真盘命中——1986 丙寅 hour4 陀罗居疾厄暗疾缠绵；1988 戊辰盘辰戌丑未生人为福', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 4, 'female');
    expect(detectLiunianYangtuoDayueTrigger('辰', c1).some((t) => t.includes('暗疾缠绵'))).toBe(true);
    const c2 = buildChart(1988, 2, 18, '戊', '辰', 0);
    expect(detectLiunianYangtuoDayueTrigger('子', c2).some((t) => t.includes('生人为福'))).toBe(true);
  });
});
