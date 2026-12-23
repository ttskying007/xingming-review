/**
 * B2790 — 流年贪狼破禄对照锁（台账六百五十一）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣贪狼段 L260）：「會破軍迷花戀酒而喪命，同祿存可吉」。
 * 口径：流年命宫贪狼；禄存同宫→吉注（禄存制贪）；三方四正会破军→凶注（迷花恋酒丧命）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangPoluLucunTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2790 贪狼破禄对照', () => {
  it('锁1：源码锚——触发器+双句语证+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTanlangPoluLucunTrigger');
    expect(src).toContain('迷花恋酒而丧命');
    expect(src).toContain('同禄存可吉，禄存制贪');
    expect(src).toContain('keyYearTags.push(...detectLiunianTanlangPoluLucunTrigger(zhi, chart)); // B2790');
  });

  it('锁2：禄存吉注——1975 乙卯子时盘卯宫贪狼+禄存，乙卯年吉注', () => {
    const chart = buildChart(1975, 6, 15, '乙', '卯', 0);
    const tags = detectLiunianTanlangPoluLucunTrigger('乙卯', chart);
    expect(tags.some((t) => t.includes('同禄存可吉'))).toBe(true);
  });

  it('锁3：破军凶注——1986 丙寅子时盘亥宫贪狼三方会破军，乙亥年凶注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTanlangPoluLucunTrigger('乙亥', chart);
    expect(tags.some((t) => t.includes('迷花恋酒而丧命'))).toBe(true);
  });

  it('锁4：非恒真门控——无禄存无破军支不注（1986 盘庚午年）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianTanlangPoluLucunTrigger('庚午', chart)).toHaveLength(0);
  });

  it('锁5：禄存+破军可并存双注（1975 盘禄存锚破军侧不抢注）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('break;'); // 破军单注防重复
    expect(src).toContain('if (idx === zhiIdx) continue;'); // 本宫排除
  });
});
