/**
 * B2870 — 魁钺格剩余四句流年注记锁（台账七百三十）
 * 语证锚（《紫微斗数全书》卷三 L573-577 魁钺格）：
 *   ①「魁钺夹命为奇格 如命安在辰宫，魁在卯，钺在巳宫是也」
 *   ②「魁钺命身多折桂 如吉方论，在命身最妙，三方次之」
 *   ③「魁钺重逢杀凑痼疾尤多 杀乃羊铃空劫」
 *   ④「魁钺辅星为福寿 二上在命，诸宫福寿双全」
 * （L575 台辅贵句 B2864 已实装；本命层魁钺夹命 B290 star_flanking 已实装——
 *   本批为流年命宫层补全。）
 * 真锚（探测实证，1986丙 2-8 魁@卯/钺@巳？按年干丙安位）：
 *   夹命=1986 h=0 流甲戌；福寿=1986 h=0 流甲亥（魁钺辅弼同垣）；
 *   折桂=1981 h=0 流甲子（魁@丑坐命）；痼疾=1981 h=0 流甲寅（三方羊铃凑）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKuiyueGeyueSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
}

describe('B2870 魁钺格剩余四句流年注记', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianKuiyueGeyueSuppTrigger');
    expect(src).toContain('魁钺夹命为奇格');
    expect(src).toContain('魁钺命身多折桂');
    expect(src).toContain('魁钺重逢杀凑痼疾尤多');
    expect(src).toContain('魁钺辅星为福寿');
    expect(src).toContain('keyYearTags.push(...detectLiunianKuiyueGeyueSuppTrigger(zhi, chart)); // B2870');
  });

  it('锁2：魁钺夹流年命宫奇格——1986 h=0 流甲戌 真锚', () => {
    const chart = buildChart(1986, 2, 8, 0);
    const tags = detectLiunianKuiyueGeyueSuppTrigger('甲戌', chart);
    expect(tags.some((t) => t.includes('左右相夹') && t.includes('奇格'))).toBe(true);
  });

  it('锁3：魁钺辅弼同垣福寿——1986 h=0 流甲亥 真锚', () => {
    const chart = buildChart(1986, 2, 8, 0);
    const tags = detectLiunianKuiyueGeyueSuppTrigger('甲亥', chart);
    expect(tags.some((t) => t.includes('福寿双全'))).toBe(true);
  });

  it('锁4：魁钺坐命折桂+三方杀凑痼疾——1981 h=0 流甲寅 真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianKuiyueGeyueSuppTrigger('甲寅', chart);
    expect(tags.some((t) => t.includes('多折桂'))).toBe(true);
    expect(tags.some((t) => t.includes('痼疾尤多'))).toBe(true);
  });
});
