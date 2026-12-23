/**
 * B3149 — 化科/化忌答曰族残余 5 支补装锁
 * 语证：《紫微斗数全书》卷三化科篇答曰（wikisource）：「科星上界应试，主掌文墨之星。
 *   守身命权禄相逢宰臣之贵」；化忌篇答曰：「小限逢之一年不足，大限十年悔吝。二限太岁
 *   交临，断然蹭蹬……如会紫府、昌曲、左右、科权禄，与忌同宫又兼四杀共处，即发财亦不
 *   佳，功名亦不成就。如单逢四杀、耗使、劫空，主奔波带疾。僧道流移还俗。处事只求七分」。
 * B2847 已装 5 支；本批补 5 支：科①a 上界应试文墨/①b 权禄相逢宰臣之贵；
 * 忌③a 大限悔吝二限蹭蹬/⑤a 会吉兼四杀发财亦不佳/⑤b 单逢四杀奔波带疾只求七分。
 * 诚实登记不装 2 句：「守身命一生不顺」（本命域，流年层口径外）、「与科星拱照冲同论」
 * （方法论尾句语义歧义不臆造）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHuakejiDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender = 'male') {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B3149 化科化忌答曰残余族', () => {
  it('锁1：源码锚——5 支语证句+诚实登记 2 句', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('科星上界应试主掌文墨之星');
    expect(src).toContain('守身命宰臣之贵');
    expect(src).toContain('大限十年悔吝之象');
    expect(src).toContain('即发财亦不佳功名亦不成就');
    expect(src).toContain('处事只求七分');
    expect(src).toContain('诚实登记不装 2 句');
  });

  it('锁2：真盘命中——1986 丙寅盘化忌守命@亥（hour0）：大限悔吝+会吉兼四杀', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianHuakejiDayueTrigger('亥', chart);
    expect(tags.some((t) => t.includes('断然蹭蹬'))).toBe(true);
    expect(tags.some((t) => t.includes('功名亦不成就'))).toBe(true);
  });

  it('锁3：真盘命中——1986 丙寅盘化科守命@戌（hour0）：宰臣之贵', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianHuakejiDayueTrigger('戌', chart);
    expect(tags.some((t) => t.includes('宰臣之贵'))).toBe(true);
  });

  it('锁4：真盘命中——1990 庚午盘单逢四杀@丑（hour8）：奔波带疾只求七分', () => {
    const chart = buildChart(1990, 9, 20, '庚', '午', 8);
    const tags = detectLiunianHuakejiDayueTrigger('丑', chart);
    expect(tags.some((t) => t.includes('只求七分'))).toBe(true);
    expect(tags.some((t) => t.includes('奔波带疾'))).toBe(true);
  });
});
