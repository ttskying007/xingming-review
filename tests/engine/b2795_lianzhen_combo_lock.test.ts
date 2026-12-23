/**
 * B2795 — 流年廉贞组合注记族锁（台账六百五十六）
 * 语证锚（《紫微斗数全书》卷三·廉贞篇答曰 L247）：
 *   「逢帝座執威權」「遇祿存主富貴」「遇文昌好禮樂」「遇殺曜顯武職」
 *   「遇刑忌則膿血不免」「遇白虎則刑杖難逃」。
 * 诚实登记：廉武永不同宫（木压蛇伤句不实装）；「限逢巨门陷地是非官司」为大限语境待后续批。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianLianzhenComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

function mockChart(inject: { main?: string[]; aux?: string[]; sha?: string[] }): ZiweiChart {
  const palaces = Array.from({ length: 12 }, (_, i) => ({
    name: `宫${i}`, dizhi: '子丑寅卯辰巳午未申酉戌亥'[i],
    mainStars: i === 0 ? ['廉贞'] : [],
    auxStars: i === 0 ? inject.aux ?? [] : [],
    shaStars: i === 0 ? inject.sha ?? [] : [],
    miscStars: [],
  })) as unknown as ZiweiChart['palaces'];
  return { palaces, mingGong: 0, shenGong: 0 } as unknown as ZiweiChart;
}

describe('B2795 廉贞组合族', () => {
  it('锁1：源码锚——触发器+六句语证原文+挂载链+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianLianzhenComboTrigger');
    expect(src).toContain('逢帝座执威权');
    expect(src).toContain('遇禄存主富贵');
    expect(src).toContain('遇文昌好礼乐');
    expect(src).toContain('遇杀曜显武职');
    expect(src).toContain('遇刑忌则脓血不免');
    expect(src).toContain('遇白虎则刑杖难逃');
    expect(src).toContain('keyYearTags.push(...detectLiunianLianzhenComboTrigger(zhi, chart, gan)); // B2795');
    expect(src).toContain('廉武永不同宫'); // 诚实登记锚
  });

  it('锁2：真盘帝座+杀曜——1986 丙寅子时盘廉破@卯，己卯年双注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianLianzhenComboTrigger('己卯', chart, '丙');
    expect(tags.some((t) => t.includes('执威权'))).toBe(true);
    expect(tags.some((t) => t.includes('显武职'))).toBe(true);
  });

  it('锁3：真盘禄存——1992 壬申寅时盘廉贪@亥，乙亥年富贵注', () => {
    const chart = buildChart(1992, 9, 9, '壬', '申', 2);
    const tags = detectLiunianLianzhenComboTrigger('乙亥', chart, '壬');
    expect(tags.some((t) => t.includes('遇禄存主富贵'))).toBe(true);
  });

  it('锁4：真盘文昌——1990 庚午巳时盘廉杀@未，乙未年礼乐注', () => {
    const chart = buildChart(1990, 7, 14, '庚', '午', 3);
    const tags = detectLiunianLianzhenComboTrigger('乙未', chart, '庚');
    expect(tags.some((t) => t.includes('好礼乐'))).toBe(true);
  });

  it('锁5：mock 刑忌/白虎分支——天刑+白虎同宫脓血/刑杖注', () => {
    const chart = mockChart({ sha: ['天刑', '白虎'] });
    const tags = detectLiunianLianzhenComboTrigger('甲子', chart, '甲');
    expect(tags.some((t) => t.includes('脓血不免'))).toBe(true);
    expect(tags.some((t) => t.includes('刑杖难逃'))).toBe(true);
  });

  it('锁6：非恒真门控——廉贞独坐无吉凶佐不注（mock 空盘）', () => {
    const chart = mockChart({});
    expect(detectLiunianLianzhenComboTrigger('甲子', chart, '甲')).toHaveLength(0);
  });
});
