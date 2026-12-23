/**
 * B2837 — 流年文昌歌曰剩句族锁（台账六百九十八）
 * 语证锚（《紫微斗数全书》卷三 L288 文昌篇，B2804 已做 3 支后的剩句）：
 *   歌曰「文昌主科甲，辰巳是旺地，利午嫌卯酉」
 *   答曰「女人加吉得地，衣祿充足。四殺沖破，偏房下賤，僧道宜之」。
 * 全真锚：5/5 支均真实盘命中（1986 丙寅盘：戌时文昌@戌加吉/酉时文昌@酉天钺嫌卯酉/
 *   午时文昌@午擎羊利午+偏房僧道/巳时文昌@巳禄存旺地）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianWenchangGeSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2837 文昌歌曰剩句族', () => {
  it('锁1：源码锚——触发器+语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianWenchangGeSuppTrigger');
    expect(src).toContain('辰巳是旺地');
    expect(src).toContain('利午嫌卯酉');
    expect(src).toContain('衣禄充足');
    expect(src).toContain('偏房僧道');
    expect(src).toContain('keyYearTags.push(...detectLiunianWenchangGeSuppTrigger(zhi, chart)); // B2837');
  });

  it('锁2：辰巳旺地——1986 丙寅巳时盘文昌@巳禄存，巳流年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    const tags = detectLiunianWenchangGeSuppTrigger('巳', chart);
    expect(tags.some((t) => t.includes('是旺地'))).toBe(true);
  });

  it('锁3：利午+偏房僧道双注并存——1986 丙寅午时盘文昌@午擎羊，午流年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianWenchangGeSuppTrigger('午', chart);
    expect(tags.some((t) => t.includes('之利午，'))).toBe(true);
    expect(tags.some((t) => t.includes('偏房僧道'))).toBe(true);
  });

  it('锁4：嫌卯酉+衣禄充足（加吉无杀）——1986 丙寅酉时盘文昌@酉天钺，酉流年；戌时衣禄充足', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 1);
    const tags = detectLiunianWenchangGeSuppTrigger('酉', chart);
    expect(tags.some((t) => t.includes('之嫌卯酉'))).toBe(true);
    const chart2 = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags2 = detectLiunianWenchangGeSuppTrigger('戌', chart2);
    expect(tags2.some((t) => t.includes('衣禄充足'))).toBe(true);
  });
});
