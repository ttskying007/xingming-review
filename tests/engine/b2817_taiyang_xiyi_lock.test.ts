/**
 * B2817 — 流年太阳希夷曰补注锁（台账六百七十八）
 * 语证锚（《紫微斗数全书》卷三 L233 希夷先生曰）：
 *   「喜輔弼而佐君象，以祿存而助福」「所忌者，巨暗遭逢」「所樂者，太陰相旺」
 *   「若得左右、昌曲、魁鉺三合拱照財官二宮，富貴極品」。
 * 双面语证政策：巨暗遭逢忌注与 B2798 日巨承恩吉注并存（B2800 同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaiyangXiyiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2817 太阳希夷曰补注族', () => {
  it('锁1：源码锚——触发器+四句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTaiyangXiyiTrigger');
    expect(src).toContain('喜辅弼而佐君象');
    expect(src).toContain('以禄存而助福');
    expect(src).toContain('巨暗遭逢');
    expect(src).toContain('富贵极品');
    expect(src).toContain('keyYearTags.push(...detectLiunianTaiyangXiyiTrigger(zhi, chart)); // B2817');
  });

  it('锁2：辅弼佐君——1986 丙寅辰时盘太阳天梁左辅@卯，丁卯年佐君注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianTaiyangXiyiTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('辅弼佐君'))).toBe(true);
  });

  it('锁3：禄存助福——1986 丙寅申时盘日月@丑（三方禄存），乙丑年助福注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 8);
    const tags = detectLiunianTaiyangXiyiTrigger('乙丑', chart);
    expect(tags.some((t) => t.includes('禄存而助福'))).toBe(true);
  });

  it('锁4：巨暗遭逢——1986 丙寅寅时盘日巨文昌@申，壬申年忌注+承恩吉注并存', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTaiyangXiyiTrigger('壬申', chart);
    expect(tags.some((t) => t.includes('巨暗遭逢'))).toBe(true);
  });

  it('锁5：贵人三合拱照富贵极品——1994 甲戌子时盘日月魁@丑，乙丑年极品注', () => {
    const chart = buildChart(1994, 8, 8, '甲', '戌', 0);
    const tags = detectLiunianTaiyangXiyiTrigger('乙丑', chart);
    expect(tags.some((t) => t.includes('富贵极品'))).toBe(true);
    expect(tags.some((t) => t.includes('天魁'))).toBe(true);
  });
});
