/**
 * B2800 — 流年天机高艺+日月同照锁（台账六百六十一）
 * 语证锚（《紫微斗数全书》卷三）：天机篇答曰 L222「或守於身，更逢天梁，必有高藝隨身」；
 * 太阳篇答曰 L232「更得太陰同照，富貴全美」。
 * 口径：流年命宫机梁同宫（辰戌）→高艺随身注；太阳命宫+太阴同宫/对照→富贵全美吉注
 * （与 B2798 骤发句同组合双面语证并存）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianjiTaiyangSpecialTrigger, detectLiunianTaiyangComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2800 天机高艺+日月同照', () => {
  it('锁1：源码锚——触发器+两句语证原文+挂载链+双面登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianjiTaiyangSpecialTrigger');
    expect(src).toContain('必有高艺随身');
    expect(src).toContain('更得太阴同照富贵全美');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianjiTaiyangSpecialTrigger(zhi, chart)); // B2800');
    expect(src).toContain('B2798「骤发贵无伦」同组合双面语证'); // 双面登记锚
  });

  it('锁2：机梁高艺——1986 丙寅寅时盘机梁@戌，甲戌年高艺注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTianjiTaiyangSpecialTrigger('甲戌', chart);
    expect(tags.some((t) => t.includes('高艺随身'))).toBe(true);
  });

  it('锁3：日月同照（对照）——1986 丙寅子时盘太阳@辰（太阴对照），戊辰年富贵全美注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTianjiTaiyangSpecialTrigger('戊辰', chart);
    expect(tags.some((t) => t.includes('富贵全美'))).toBe(true);
  });

  it('锁4：同宫与对照双路——日月同宫盘（丑）也能触发富贵全美（B2798 锁2 同盘双注并存）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 8);
    const tags = detectLiunianTianjiTaiyangSpecialTrigger('己丑', chart);
    expect(tags.some((t) => t.includes('富贵全美'))).toBe(true);
    const tags2 = detectLiunianTaiyangComboTrigger('己丑', chart);
    expect(tags2.some((t) => t.includes('骤发贵无伦'))).toBe(true);
  });

  it('锁5：非恒真门控——无机梁无太阳支空注（1986 盘庚午年）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianTianjiTaiyangSpecialTrigger('庚午', chart)).toHaveLength(0);
  });
});
