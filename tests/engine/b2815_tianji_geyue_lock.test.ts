/**
 * B2815 — 流年天机歌曰锁（台账六百七十六）
 * 语证锚（《紫微斗数全书》卷三 L224-226 天机歌曰）：
 *   「會吉主享福，入格居翰林」「巨門同一位，武職壓邊庭」「亦要權逢殺，方可立功名」。
 * 多支并存政策：天机@午（擎羊同宫+三方会吉）年会吉/权杀双注齐出（B2800 双面语证同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTianjiGeYueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2815 天机歌曰族', () => {
  it('锁1：源码锚——触发器+三句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTianjiGeYueTrigger');
    expect(src).toContain('会吉主享福');
    expect(src).toContain('武职压边庭');
    expect(src).toContain('方可立功名');
    expect(src).toContain('keyYearTags.push(...detectLiunianTianjiGeYueTrigger(zhi, chart)); // B2815');
  });

  it('锁2：会吉享福翰林——1986 丙寅子时盘天机@午（三方会吉），庚午年吉注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTianjiGeYueTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('会吉主享福'))).toBe(true);
  });

  it('锁3：权逢杀功名——同盘天机擎羊@午，庚午年杀权注（会吉+权杀双注并存）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTianjiGeYueTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('方可立功名'))).toBe(true);
    expect(tags.some((t) => t.includes('擎羊'))).toBe(true);
    expect(tags.length).toBeGreaterThanOrEqual(2);
  });

  it('锁4：巨门武职压边庭——1986 丙寅申时盘机巨@卯，丁卯年武职注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 8);
    const tags = detectLiunianTianjiGeYueTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('武职压边庭'))).toBe(true);
  });

  it('锁5：非恒真门控——无天机宫空注（1986 子时亥宫无天机）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianTianjiGeYueTrigger('乙亥', chart)).toHaveLength(0);
  });
});
