/**
 * B2807 — 流年辅弼歌曰锁（台账六百六十八）
 * 语证锚（《紫微斗数全书》卷三 L306 辅弼歌曰）：
 *   「失君為無用，三合宜見君，若在紫微位，爵祿不須論」「若與廉貞並，惡賤遭鉗髡」
 *   「喜居日月側，文人遇禹門」。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianFubiGeYueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2807 辅弼歌曰族', () => {
  it('锁1：源码锚——触发器+三句语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianFubiGeYueTrigger');
    expect(src).toContain('三合宜见君');
    expect(src).toContain('爵禄不须论');
    expect(src).toContain('恶贱遭钳髡');
    expect(src).toContain('喜居日月侧');
    expect(src).toContain('文人遇禹门');
    expect(src).toContain('keyYearTags.push(...detectLiunianFubiGeYueTrigger(zhi, chart)); // B2807');
  });

  it('锁2：三合见君+日月侧双注——1986 丙寅子时盘左辅@卯（三方紫微/邻宫日月侧），丁卯年双注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianFubiGeYueTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('爵禄不须论'))).toBe(true);
    expect(tags.some((t) => t.includes('文人遇禹门'))).toBe(true);
  });

  it('锁3：廉贞并凶注——1986 丙寅子时盘右弼@亥（廉贪同宫），乙亥年钳髡注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianFubiGeYueTrigger('乙亥', chart);
    expect(tags.some((t) => t.includes('恶贱遭钳髡'))).toBe(true);
  });

  it('锁4：非恒真门控——无辅弼宫空注（1986 子时子宫无辅弼）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianFubiGeYueTrigger('甲子', chart)).toHaveLength(0);
  });

  it('锁5：家族并存——同盘丁卯年 B2806 紫府冲照与 B2807 见君两族同触（不同语证并存）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const t6 = detectLiunianFubiGeYueTrigger('丁卯', chart);
    expect(t6.some((t) => t.includes('爵禄不须论'))).toBe(true);
    expect(t6.some((t) => t.includes('财官双美'))).toBe(false); // B2806 族不混入 B2807 族
  });
});
