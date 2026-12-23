/**
 * B2858 — 流年天空地劫卷一答曰族锁（台账七百二十）
 * 语证锚（《紫微斗数全书》卷一 L491 问天空地劫所主若何·希夷先生曰）：
 *   「二星守身命，遇吉则吉，遇凶则凶。如四杀冲照，轻者下贱，重者六畜之命。
 *   僧道不正，女子婢妾，刑克孤独。大抵二星俱不宜见，定主破财，二限逢之必凶」
 *   + L495 歌曰「劫空为害最愁人，才智英雄误一身，只好为僧并学术，堆金积玉也须贫」。
 * 与 B2701（地劫篇/天空篇入限吉凶诀）互补不重复：本族走卷一问星答曰语义。
 * 真锚：流亥=1984/1986/1990/1992/1996 五盘流年命宫均劫空同守（探测实证）；
 *   四杀冲照天然锚=1984（擎羊）/1990（铃星+陀罗）/1986（铃星）；无杀锚=1992/1996。
 * mock 锚：无（四杀冲照/无杀两态均有天然盘）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKongjieDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2858 流年天空地劫卷一答曰族', () => {
  it('锁1：源码锚——触发器+答曰语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianKongjieDayueTrigger');
    expect(src).toContain('轻者下贱');
    expect(src).toContain('重者六畜之命');
    expect(src).toContain('僧道不正女子婢妾刑克孤独');
    expect(src).toContain('定主破财二限逢之必凶');
    expect(src).toContain('遇吉则吉遇凶则凶');
    expect(src).toContain('堆金积玉也须贫');
    expect(src).toContain('keyYearTags.push(...detectLiunianKongjieDayueTrigger(zhi, chart)); // B2858');
  });

  it('锁2：四杀冲照轻者下贱——1984 擎羊/1986 铃星 真锚', () => {
    const c84 = buildChart(1984, 12, 25, '甲', '子', 0);
    const t84 = detectLiunianKongjieDayueTrigger('亥', c84);
    expect(t84.some((t) => t.includes('轻者下贱'))).toBe(true);
    expect(t84.some((t) => t.includes('定主破财二限逢之必凶'))).toBe(true);
    const c86 = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianKongjieDayueTrigger('亥', c86).some((t) => t.includes('轻者下贱'))).toBe(true);
  });

  it('锁3：重者六畜之命（≥2杀）+劫空同守歌曰——1990 真锚', () => {
    const c90 = buildChart(1990, 5, 20, '庚', '午', 0);
    const t90 = detectLiunianKongjieDayueTrigger('亥', c90);
    expect(t90.some((t) => t.includes('重者六畜之命'))).toBe(true);
    expect(t90.some((t) => t.includes('堆金积玉也须贫'))).toBe(true);
  });

  it('锁4：无杀冲照遇吉则吉——1992 真锚 + 非劫空流年零命中', () => {
    const c92 = buildChart(1992, 3, 15, '壬', '申', 0);
    const t92 = detectLiunianKongjieDayueTrigger('亥', c92);
    expect(t92.some((t) => t.includes('遇吉则吉遇凶则凶'))).toBe(true);
    expect(t92.some((t) => t.includes('定主破财'))).toBe(true);
    expect(detectLiunianKongjieDayueTrigger('午', c92)).toEqual([]);
  });
});
