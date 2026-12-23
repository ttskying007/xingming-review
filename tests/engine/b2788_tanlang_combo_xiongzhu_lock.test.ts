/**
 * B2788 — 流年贪狼组合凶注族锁（台账六百四十九）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣贪狼段 L260）：
 *   ①「遇廉貞也不潔」「與貞同，公庭必定遭刑」（廉贪同宫，安星唯巳亥）
 *   ②「與武曲同度，為人諂佞奸貪，每存肥己之心，並無濟人之意」（武贪同宫，丑未）
 *   ③「昌曲同度，必多虛而少實」（贪狼+昌曲同宫，安星昌曲同宫于寅申）
 * 诚实登记不实装（安星组合不发生）：四杀同宫（羊陀永不同宫）/羊陀交并/贪破同宫/贪巨同宫。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangComboTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2788 贪狼组合凶注族', () => {
  it('锁1：源码锚——触发器+三句语证原文+诚实登记+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTanlangComboTrigger');
    expect(src).toContain('公庭必定遭刑');
    expect(src).toContain('为人谄佞奸贪');
    expect(src).toContain('必多虚而少实');
    expect(src).toContain('诚实登记不实装'); // 四杀/羊陀/贪破/贪巨 安星不发生
    expect(src).toContain('keyYearTags.push(...detectLiunianTanlangComboTrigger(zhi, chart)); // B2788');
  });

  it('锁2：廉贪同宫——2000 己卯盘巳宫廉贪，己巳年触发刑讼注', () => {
    const chart = buildChart(2000, 1, 1, '己', '卯', 0);
    const tags = detectLiunianTanlangComboTrigger('己巳', chart);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('公庭必定遭刑');
    expect(tags[0]).toContain('巳宫');
  });

  it('锁3：武贪同宫——1980 庚申盘丑宫武贪，乙丑年触发谄佞注', () => {
    const chart = buildChart(1980, 3, 10, '庚', '申', 4);
    const tags = detectLiunianTanlangComboTrigger('乙丑', chart);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('谄佞奸贪');
  });

  it('锁4：昌曲同度——1986 丙寅寅时盘未宫武贪+昌曲，辛未年双注（武贪+昌曲）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 3);
    const tags = detectLiunianTanlangComboTrigger('辛未', chart);
    expect(tags.length).toBe(2);
    expect(tags.some((t) => t.includes('谄佞奸贪'))).toBe(true);
    expect(tags.some((t) => t.includes('必多虚而少实'))).toBe(true);
  });

  it('锁5：非恒真门控——无组合支不注+整干支/单支双入口兼容', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 5);
    expect(detectLiunianTanlangComboTrigger('甲子', chart)).toHaveLength(0);
    // 单支入口（装配链传 zhi 单支）
    const chart2 = buildChart(2000, 1, 1, '己', '卯', 0);
    expect(detectLiunianTanlangComboTrigger('巳', chart2).length).toBe(1);
  });
});
