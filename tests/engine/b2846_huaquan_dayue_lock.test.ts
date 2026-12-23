/**
 * B2846 — 流年化权答曰族锁（台账七百七）
 * 语证锚（《紫微斗数全书》卷三 L330 化权篇答曰）：「科权相逢必定文章冠世，人皆钦仰」
 *   「如逢羊陀耗使劫空，听谗贻累，官灾贬谪」「女人得之内外称志，可作命妇」
 *   「僧道掌山林有师号」。B2703 已做权星入限诀（权喜非常/武贪得成），本批补答曰 4 支。
 * 全真锚：4/4 支均真实盘命中（1986 丙寅盘天机化权：@巳科禄相逢→文章冠世/@午恶曜→听谗官灾/
 *   @戌天梁同宫→师号+女命命妇）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHuaquanDayueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender = 'male') {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B2846 化权答曰族', () => {
  it('锁1：源码锚——触发器+四句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianHuaquanDayueTrigger');
    expect(src).toContain('文章冠世');
    expect(src).toContain('听谗贻累');
    expect(src).toContain('可作命妇');
    expect(src).toContain('掌山林有师号');
    expect(src).toContain('keyYearTags.push(...detectLiunianHuaquanDayueTrigger(zhi, chart)); // B2846');
  });

  it('锁2：文章冠世——1986 丙寅盘天机化权@巳（化禄天同同宫三方逢）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    expect(detectLiunianHuaquanDayueTrigger('巳', chart).some((t) => t.includes('文章冠世'))).toBe(true);
  });

  it('锁3：听谗贻累官灾——1986 午宫化权天机恶曜冲会', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianHuaquanDayueTrigger('午', chart).some((t) => t.includes('听谗贻累'))).toBe(true);
  });

  it('锁4：师号+女命命妇——1986 戌宫天机天梁化权（女命）', () => {
    const c1 = buildChart(1986, 2, 8, '丙', '寅', 2);
    expect(detectLiunianHuaquanDayueTrigger('戌', c1).some((t) => t.includes('师号'))).toBe(true);
    const c2 = buildChart(1986, 2, 8, '丙', '寅', 2, 'female');
    expect(detectLiunianHuaquanDayueTrigger('戌', c2).some((t) => t.includes('命妇'))).toBe(true);
  });
});
