/**
 * B3148 — 化权答曰残句「小限相逢，无有不吉。大限十年，必然遂志」补装锁
 * 语证：《紫微斗数全书》卷三化权篇答曰（wikisource L14676）：「权星掌判生杀之神。守身命
 *   科禄相逢出将入相。科权相逢必定文章冠世，人皆钦仰。小限相逢，无有不吉。大限十年，必然
 *   遂志。如逢羊陀耗使劫空，听谗贻累，官灾贬谪……」
 * B2846 已装 6 断句（文章冠世/听谗官灾/命妇/师号/出将入相并句/掌判生杀并句），
 * 本批补支⑤：流年命宫坐化权且无羊陀耗使劫空冲会（吉断前提——「无有不吉」须恶曜不冲）
 * → 小限大限吉注。纯注记不改评分（B2626）。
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

describe('B3148 化权小限大限残句', () => {
  it('锁1：源码锚——支⑤语证句+B3148 标记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('小限相逢无有不吉，掌判生杀之神临命');
    expect(src).toContain('（《全书》化权答曰：小限相逢无有不吉大限十年必然遂志）');
    expect(src).toContain('B3148 补残句');
  });

  it('锁2：真盘命中——1986 丙寅盘天机化权@巳（无恶曜冲会）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    const tags = detectLiunianHuaquanDayueTrigger('巳', chart);
    expect(tags.filter((t) => t.includes('无有不吉')).length).toBe(1);
    expect(tags.some((t) => t.includes('必然遂志'))).toBe(true);
  });

  it('锁3：恶曜冲会豁免——1986 午宫化权恶曜冲会时不触发吉断', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianHuaquanDayueTrigger('午', chart);
    expect(tags.some((t) => t.includes('听谗贻累'))).toBe(true);
    expect(tags.some((t) => t.includes('无有不吉'))).toBe(false);
  });

  it('锁4：非守命宫不触发', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    // 流年支取化权宫以外的支（巳=化权宫；取亥对照验证）
    const tags = detectLiunianHuaquanDayueTrigger('亥', chart);
    expect(tags.some((t) => t.includes('无有不吉'))).toBe(false);
  });
});
