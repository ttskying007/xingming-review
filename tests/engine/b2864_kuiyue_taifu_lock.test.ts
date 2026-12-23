/**
 * B2864 — 流年魁钺台辅贵格锁（台账七百二十六）
 * 语证锚（《紫微斗数全书》卷三 L572 魁钺格）：
 *   「魁钺昌曲禄存扶刑杀无冲台辅贵——命身妙三方，次见刑杀冲会者平常，只宜僧道」。
 * 与 B2808（L203 诸星论「魁钺三台星会吉星则三台八座」）互补：彼为魁钺×流年命宫会吉；
 *   本格补全「刑杀无冲」要件与「刑杀冲会→平常只宜僧道」反向判据。
 * 口径：流年命宫（流年支本宫）有天魁/天钺；①命宫或身宫三方四正吉曜族（魁钺/昌曲/
 *   辅弼/禄存）≥3 且刑杀（羊陀火铃）无冲 → 台辅贵；②吉≥2 但刑杀冲会 → 平常注。
 * 真锚（探测实证）：
 *   台辅贵：1981辛 2-8 h=1 流甲寅/甲午（魁@寅、命三方紫破廉贪武杀+昌曲禄存无刑杀）；
 *   平常：1981辛 2-8 h=0 流甲寅（命宫太阳巨门天魁+火星，三方羊陀擎羊铃星冲会）；
 *         1984甲 2-8 h=0 流甲丑（火铃冲会）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianKuiyueTaifuGuiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, hourIdx: number) {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  const c = calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, gender: 'male',
  });
  return c;
}

describe('B2864 流年魁钺台辅贵格', () => {
  it('锁1：源码锚——触发器+卷三语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianKuiyueTaifuGuiTrigger');
    expect(src).toContain('魁钺昌曲禄存扶刑杀无冲台辅贵');
    expect(src).toContain('次见刑杀冲会者平常只宜僧道');
    expect(src).toContain('keyYearTags.push(...detectLiunianKuiyueTaifuGuiTrigger(zhi, chart)); // B2864');
  });

  it('锁2：刑杀无冲台辅贵——1981辛 h=1 流甲寅/甲午 真锚', () => {
    const chart = buildChart(1981, 2, 8, 1);
    for (const lz of ['甲寅', '甲午']) {
      const tags = detectLiunianKuiyueTaifuGuiTrigger(lz, chart);
      expect(tags.some((t) => t.includes('刑杀无冲台辅贵'))).toBe(true);
      expect(tags.some((t) => t.includes('卷三魁钺格'))).toBe(true);
    }
  });

  it('锁3：刑杀冲会平常只宜僧道——1981辛 h=0 流甲寅 真锚', () => {
    const chart = buildChart(1981, 2, 8, 0);
    const tags = detectLiunianKuiyueTaifuGuiTrigger('甲寅', chart);
    expect(tags.some((t) => t.includes('平常之格只宜僧道'))).toBe(true);
    expect(tags.some((t) => t.includes('刑杀冲会'))).toBe(true);
  });

  it('锁4：第二真锚+恒真守卫——1984甲 h=0 流甲丑平常/无魁钺宫空注', () => {
    const chart = buildChart(1984, 2, 8, 0);
    expect(detectLiunianKuiyueTaifuGuiTrigger('甲丑', chart).some((t) => t.includes('平常之格只宜僧道'))).toBe(true);
    // 1986丙 2-8 h=0 子宫无魁钺（B2808 锁4 同盘）→ 空注不恒真
    const chart86 = buildChart(1986, 2, 8, 0);
    expect(detectLiunianKuiyueTaifuGuiTrigger('甲子', chart86)).toHaveLength(0);
  });
});
