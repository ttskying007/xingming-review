/**
 * B2789 — 流年贪狼犯帝座锁（台账六百五十）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣贪狼段 L260）：
 *   「若犯帝座，無制便為無益之人。得輔弼昌曲夾制，則無此論」。
 * 口径：帝座=紫微；流年命宫紫微贪狼同宫（安星卯酉）→凶注；
 *   命宫前后邻宫辅弼昌曲夹命 → 「得夹制则无此论」缓冲注。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangDizuoTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

/** mock 夹制盘：紫贪@idx，邻宫可控辅星 */
function mockChart(idx: number, prevAux: string[], nextAux: string[]): ZiweiChart {
  const palaces = Array.from({ length: 12 }, (_, i) => ({
    name: `宫${i}`, dizhi: '子丑寅卯辰巳午未申酉戌亥'[i],
    mainStars: i === idx ? ['紫微', '贪狼'] : [],
    auxStars: i === (idx + 11) % 12 ? prevAux : i === (idx + 1) % 12 ? nextAux : [],
    shaStars: [], miscStars: [],
  })) as unknown as ZiweiChart['palaces'];
  return { palaces, mingGong: 0, shenGong: 0 } as unknown as ZiweiChart;
}

describe('B2789 贪狼犯帝座', () => {
  it('锁1：源码锚——触发器+双语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTanlangDizuoTrigger');
    expect(src).toContain('无制便为无益之人');
    expect(src).toContain('夹制，则无此论');
    expect(src).toContain('keyYearTags.push(...detectLiunianTanlangDizuoTrigger(zhi, chart)); // B2789');
  });

  it('锁2：真盘触发——1984 甲子寅时盘紫贪@酉，癸酉年无制凶注', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 2);
    const tags = detectLiunianTanlangDizuoTrigger('癸酉', chart);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('无制便为无益之人');
  });

  it('锁3：非紫贪不注（1986 盘甲子年紫微贪狼不同宫）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    expect(detectLiunianTanlangDizuoTrigger('甲子', chart)).toHaveLength(0);
  });

  it('锁4：夹制分支——mock 邻宫左辅/右弼夹 → 缓冲注', () => {
    const chart = mockChart(9, ['左辅'], ['右弼']);
    const tags = detectLiunianTanlangDizuoTrigger('癸酉', chart);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('夹制');
    expect(tags[0]).toContain('则无此论');
  });

  it('锁5：单边夹不构成夹制——mock 仅前邻左辅 → 无制注', () => {
    const chart = mockChart(9, ['左辅'], []);
    const tags = detectLiunianTanlangDizuoTrigger('癸酉', chart);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('无制');
  });
});
