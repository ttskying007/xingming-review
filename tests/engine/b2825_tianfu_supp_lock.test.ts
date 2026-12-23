/**
 * B2825 — 流年天府答曰希夷曰补注锁（台账六百八十六）
 * 语证锚（《紫微斗数全书》卷三 L251 答曰 + L252 希夷先生曰）：
 *   「會吉皆為富貴之基」「與昌曲會，必登首選」「逢祿存武曲，必有巨萬之富」
 *   「能制羊陀為從，能化火鈴為福」「不喜四殺沖破，雖無官貴，亦主財田富足」「若值空亡是為孤立」。
 * 8 注 6 支全部 12 基础盘真锚覆盖（无需 mock）。纯注记不改评分（B2626）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianfuSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2825 天府答曰希夷补注族', () => {
  it('锁1：源码锚——触发器+六句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianfuSuppTrigger');
    expect(src).toContain('皆为富贵之基');
    expect(src).toContain('必登首选');
    expect(src).toContain('必有巨万之富');
    expect(src).toContain('能制羊陀为从');
    expect(src).toContain('能化火铃为福');
    expect(src).toContain('亦主财田富足');
    expect(src).toContain('是为孤立');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianfuSuppTrigger(zhi, chart)); // B2825');
  });

  it('锁2：会吉+巨富+四杀冲破三注并存——1986 丙寅子时盘天府天钺@酉（三方禄存武曲+羊陀冲），癸酉年', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTianfuSuppTrigger('癸酉', chart);
    expect(tags.some((t) => t.includes('皆为富贵之基'))).toBe(true);
    expect(tags.some((t) => t.includes('必有巨万之富'))).toBe(true);
    expect(tags.some((t) => t.includes('亦主财田富足'))).toBe(true);
  });

  it('锁3：昌曲首选——1986 丙寅丑时盘天府文昌天钺@酉，癸酉年首选注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 1);
    const tags = detectLiunianTianfuSuppTrigger('癸酉', chart);
    expect(tags.some((t) => t.includes('必登首选'))).toBe(true);
  });

  it('锁4：空亡孤立——1986 丙寅午时盘天府禄存空劫@巳，己巳年孤立注（禄库逢空双面并存）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 6);
    const tags = detectLiunianTianfuSuppTrigger('己巳', chart);
    expect(tags.some((t) => t.includes('是为孤立'))).toBe(true);
  });

  it('锁5：制陀罗+化火为福+会吉三注并存——1975 乙卯巳时盘紫府陀罗火星@寅，丙寅年', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 5);
    const tags = detectLiunianTianfuSuppTrigger('丙寅', chart);
    expect(tags.some((t) => t.includes('制陀罗为从'))).toBe(true);
    expect(tags.some((t) => t.includes('化火星为福'))).toBe(true);
    expect(tags.some((t) => t.includes('皆为富贵之基'))).toBe(true);
  });
});
