/**
 * B2844 — 流年天马答曰八马族锁（台账七百五）
 * 语证锚（《紫微斗数全书》卷三 L324 天马篇答曰）：「紫府同宫谓之扶轝马；刑杀同宫谓之
 *   负尸马；火星同宫谓之战马；日月同宫谓雌雄马；逢空亡谓之死马亡马；遇陀罗谓之折足马。
 *   以上犯此数者俱主灾病，流年值之依此断」。禄马交驰支已由 B2668 覆盖不重复。
 * 全真锚：6/6 支均真实盘命中（1986 丙寅盘申宫天马太阳巨门→雌雄/空→死马亡马/火→战马；
 *   1975 乙卯盘巳宫紫微七杀天马→扶轝；2000 己卯盘巳宫廉贪陀罗天马→负尸+折足）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianmaBamaTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number) {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2844 天马答曰八马族', () => {
  it('锁1：源码锚——触发器+六马名语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianmaBamaTrigger');
    expect(src).toContain('扶轝马');
    expect(src).toContain('负尸马');
    expect(src).toContain('战马');
    expect(src).toContain('雌雄马');
    expect(src).toContain('死马亡马');
    expect(src).toContain('折足马');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianmaBamaTrigger(zhi, chart)); // B2844');
  });

  it('锁2：扶轝马——1975 乙卯盘巳宫紫微七杀天马', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 1);
    expect(detectLiunianTianmaBamaTrigger('巳', chart).some((t) => t.includes('扶轝马'))).toBe(true);
  });

  it('锁3：雌雄马+死马亡马+战马——1986 丙寅盘申宫天马（太阳巨门/地空/火星）', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 2);
    expect(detectLiunianTianmaBamaTrigger('申', c1).some((t) => t.includes('雌雄马'))).toBe(true);
    const c2 = buildChart(1986, 2, 8, '丙', '寅', 3);
    expect(detectLiunianTianmaBamaTrigger('申', c2).some((t) => t.includes('死马亡马'))).toBe(true);
    const c3 = buildChart(1986, 2, 8, '丙', '寅', 7);
    expect(detectLiunianTianmaBamaTrigger('申', c3).some((t) => t.includes('战马'))).toBe(true);
  });

  it('锁4：负尸马+折足马并存——2000 己卯盘巳宫廉贪陀罗天马', () => {
    const chart = buildChart(2000, 1, 1, '己', '卯', 0);
    const tags = detectLiunianTianmaBamaTrigger('巳', chart);
    expect(tags.some((t) => t.includes('负尸马'))).toBe(true);
    expect(tags.some((t) => t.includes('折足马'))).toBe(true);
  });
});
