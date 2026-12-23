/**
 * B2798 — 流年太阳组合注记族锁（台账六百五十九）
 * 语证锚（《紫微斗数全书》卷三·太阳篇歌诀 L235-236）：
 *   「若與太陰會，驟發貴無倫」「巨門不相犯，升殿承君恩。偏垣逢暗度，貧賤不可言」
 *   「火鈴逢若定，羊陀眼目昏。二限若值此，必定賣田園」。
 * 口径：流年命宫太阳；太阴同宫（丑未）骤发吉注；巨门同宫（寅申）承恩吉注；
 *   三方会巨门（非同宫）偏垣暗度注；同宫火铃/羊陀凶注。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTaiyangComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2798 太阳组合族', () => {
  it('锁1：源码锚——触发器+四组语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTaiyangComboTrigger');
    expect(src).toContain('若与太阴会骤发贵无伦');
    expect(src).toContain('巨门不相犯升殿承君恩');
    expect(src).toContain('偏垣逢暗度贫贱不可言');
    expect(src).toContain('火铃逢若定');
    expect(src).toContain('羊陀眼目昏');
    expect(src).toContain('keyYearTags.push(...detectLiunianTaiyangComboTrigger(zhi, chart)); // B2798');
  });

  it('锁2：日月骤发——1986 丙寅申时盘日太阴@丑，己丑年骤发吉注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 8);
    const tags = detectLiunianTaiyangComboTrigger('己丑', chart);
    expect(tags.some((t) => t.includes('骤发贵无伦'))).toBe(true);
  });

  it('锁3：日巨承恩——1986 丙寅寅时盘日巨@申，丙申年承恩吉注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTaiyangComboTrigger('丙申', chart);
    expect(tags.some((t) => t.includes('升殿承君恩'))).toBe(true);
  });

  it('锁4：偏垣暗度+羊陀——1986 丙寅子时盘太阳@辰，甲辰年暗度+目昏注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianTaiyangComboTrigger('甲辰', chart);
    expect(tags.some((t) => t.includes('偏垣逢暗度'))).toBe(true);
    expect(tags.some((t) => t.includes('眼目昏'))).toBe(true);
  });

  it('锁5：火铃——1986 丙寅丑时盘太阳@辰，戊辰年火铃注', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 1);
    const tags = detectLiunianTaiyangComboTrigger('戊辰', chart);
    expect(tags.some((t) => t.includes('火铃逢若定'))).toBe(true);
  });

  it('锁6：非恒真门控——日巨同宫年不触发偏垣暗度（else-if 互斥）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2);
    const tags = detectLiunianTaiyangComboTrigger('丙申', chart);
    expect(tags.some((t) => t.includes('偏垣逢暗度'))).toBe(false);
  });
});
