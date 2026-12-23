/**
 * B2814 — 流年天相锁（台账六百七十五）
 * 语证锚（《紫微斗数全书》卷三 L266 天相答曰）：
 *   「帝座合之則爭權」「佐日月之光，兼化廉貞之惡」
 *   「此星若臨生旺之鄉，雖不逢帝座，若得左右，則職掌威權」。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianxiangTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2814 天相族', () => {
  it('锁1：源码锚——触发器+三句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianxiangTrigger');
    expect(src).toContain('帝座合之则争权');
    expect(src).toContain('兼化廉贞之恶');
    expect(src).toContain('职掌威权');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianxiangTrigger(zhi, chart)); // B2814');
  });

  it('锁2：帝座合争权——1986 丙寅子时盘天相@丑（三方紫微），乙丑年争权注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTianxiangTrigger('乙丑', chart);
    expect(tags.some((t) => t.includes('争权'))).toBe(true);
  });

  it('锁3：化廉贞之恶——1975 乙卯巳时盘廉贞天相@午，庚午年化恶注', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 5);
    const tags = detectLiunianTianxiangTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('兼化廉贞之恶'))).toBe(true);
  });

  it('锁4：左右职掌威权——1986 丙寅寅时盘天相天钺@酉（无帝座），癸酉年威权注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTianxiangTrigger('癸酉', chart);
    expect(tags.some((t) => t.includes('职掌威权'))).toBe(true);
    expect(tags.some((t) => t.includes('争权'))).toBe(false);
  });

  it('锁5：非恒真门控——无天相宫空注（1986 子时子宫无天相）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianTianxiangTrigger('甲子', chart)).toHaveLength(0);
  });
});
