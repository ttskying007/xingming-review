/**
 * B2845 — 流年化禄答曰族锁（台账七百六）
 * 语证锚（《紫微斗数全书》卷三 L327 化禄篇答曰）：「禄为福德之神。守身命官禄之位，
 *   科权相逢必作大臣之职。小限逢之主进财入仕之喜。恶曜来临并羊陀火忌冲照，亦不为害。
 *   女人吉凑作命妇」。B2703 已做权/科/忌入限诀，本批补化禄视角 4 支。
 * 全真锚：4/4 支均真实盘命中（1986 丙寅盘天同化禄→进财入仕@寅/不为害@子/女命命妇@丑；
 *   1984 甲子盘廉贞化禄@卯科权相逢→大臣之职）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHualuDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender = 'male') {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B2845 化禄答曰族', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianHualuDayueTrigger');
    expect(src).toContain('必作大臣之职');
    expect(src).toContain('进财入仕之喜');
    expect(src).toContain('亦不为害');
    expect(src).toContain('命妇');
    expect(src).toContain('keyYearTags.push(...detectLiunianHualuDayueTrigger(zhi, chart)); // B2845');
  });

  it('锁2：进财入仕——1986 丙寅盘天同化禄@寅流年命宫', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianHualuDayueTrigger('寅', chart).some((t) => t.includes('进财入仕'))).toBe(true);
  });

  it('锁3：大臣之职——1984 甲子盘廉贞化禄@卯（官禄宫）科权相逢', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 4);
    expect(detectLiunianHualuDayueTrigger('卯', chart).some((t) => t.includes('大臣之职'))).toBe(true);
  });

  it('锁4：不为害缓冲+女命命妇——1986 子宫杀冲/女命丑宫吉凑', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianHualuDayueTrigger('子', c1).some((t) => t.includes('不为害'))).toBe(true);
    const c2 = buildChart(1986, 2, 8, '丙', '寅', 5, 'female');
    expect(detectLiunianHualuDayueTrigger('丑', c2).some((t) => t.includes('命妇'))).toBe(true);
  });
});
