/**
 * B2820 — 流年天同锁（台账六百八十一）
 * 语证锚（《紫微斗数全书》卷三 L244 天同答曰）：
 *   「不怕七殺相侵，不怕諸殺同纏」「限若逢之，一生得地，十二宮中皆曰福，無破定為祥」。
 * 诚实登记：天同七杀同宫安星不发生（天同组合系同阴/同巨/同梁/独坐）——源码分支保留，
 *   语义经 mock 同构盘验证（B2789/B2793/B2811 同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaitongTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2820 天同族', () => {
  it('锁1：源码锚——触发器+两句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTaitongTrigger');
    expect(src).toContain('不怕七杀相侵');
    expect(src).toContain('不怕诸杀同缠');
    expect(src).toContain('十二宫中皆曰福');
    expect(src).toContain('keyYearTags.push(...detectLiunianTaitongTrigger(zhi, chart)); // B2820');
  });

  it('锁2：十二宫皆福——1986 丙寅子时盘同梁@寅无破，丙寅年福注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTaitongTrigger('丙寅', chart);
    expect(tags.some((t) => t.includes('十二宫中皆曰福'))).toBe(true);
  });

  it('锁3：不怕诸杀同缠——1986 丙寅卯时盘同阴羊铃@午，庚午年解杀注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 3);
    const tags = detectLiunianTaitongTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('不怕诸杀同缠'))).toBe(true);
    expect(tags.some((t) => t.includes('擎羊、铃星'))).toBe(true);
  });

  it('锁4：七杀同宫 mock 同构锁——真盘天同七杀永不同宫（诚实登记），mock 注入不怕七杀相侵分支语义验证', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('main.includes("七杀")'); // 分支保留源码
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const palaces = base.palaces.map((p: any, i: number) =>
      i === 2 ? { ...p, mainStars: ['天同', '七杀'] } : { ...p });
    const mock = { ...base, palaces } as unknown as ZiweiChart;
    const tags = detectLiunianTaitongTrigger('丙寅', mock);
    expect(tags.some((t) => t.includes('不怕七杀相侵'))).toBe(true);
  });

  it('锁5：非恒真门控——无天同宫空注（1986 子时子宫无天同）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianTaitongTrigger('甲子', chart)).toHaveLength(0);
  });
});
