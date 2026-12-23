/**
 * B2801 — 流年紫微百官朝拱锁（台账六百六十二）
 * 语证锚（《紫微斗数全书》卷三·紫微篇玉蟾先生曰 L219-220）：
 *   「以左輔右弼為相，以天相昌曲為從，以魁鉞為傳令，以日月為分司，以祿馬為掌爵之司，
 *    以天府為帑藏之主，身命逢之，不勝其吉」「如遇四殺（羊陀火鈴）、劫空機梁沖破，定是僧道」。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianZiweiAuxTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2801 紫微百官朝拱族', () => {
  it('锁1：源码锚——触发器+六句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianZiweiAuxTrigger');
    expect(src).toContain('以左辅右弼为相');
    expect(src).toContain('以天相昌曲为从');
    expect(src).toContain('以魁钺为传令');
    expect(src).toContain('以禄马为掌爵之司');
    expect(src).toContain('以天府为帑藏之主');
    expect(src).toContain('定是僧道之论');
    expect(src).toContain('keyYearTags.push(...detectLiunianZiweiAuxTrigger(zhi, chart)); // B2801');
  });

  it('锁2：辅弼+魁钺——1986 丙寅寅时盘紫杀@亥，癸亥年双注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianZiweiAuxTrigger('癸亥', chart);
    expect(tags.some((t) => t.includes('以左辅右弼为相'))).toBe(true);
    expect(tags.some((t) => t.includes('以魁钺为传令'))).toBe(true);
  });

  it('锁3：昌曲——1986 丙寅辰时盘紫微@午，庚午年从曜注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 4);
    const tags = detectLiunianZiweiAuxTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('以天相昌曲为从'))).toBe(true);
  });

  it('锁4：四杀僧道——1986 丙寅巳时盘紫微@午，庚午年冲破凶注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    const tags = detectLiunianZiweiAuxTrigger('庚午', chart);
    expect(tags.some((t) => t.includes('定是僧道之论'))).toBe(true);
  });

  it('锁5：天府帑藏+禄马+辅弼——1988 戊辰子时盘紫府@寅，丙寅年多注', () => {
    const chart = buildChart(1988, 12, 15, '戊', '辰', 0);
    const tags = detectLiunianZiweiAuxTrigger('丙寅', chart);
    expect(tags.some((t) => t.includes('以天府为帑藏之主'))).toBe(true);
    expect(tags.some((t) => t.includes('以左辅右弼为相'))).toBe(true);
    expect(tags.some((t) => t.includes('以禄马为掌爵之司'))).toBe(true);
  });

  it('锁6：非恒真门控——紫微无佐曜无杀支空注（1986 盘甲子年紫微不在子）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianZiweiAuxTrigger('甲子', chart);
    expect(tags).toHaveLength(0); // 甲子宫无紫微
  });
});
