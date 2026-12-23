/**
 * B2823 — 流年廉贞答曰补注锁（台账六百八十四）
 * 语证锚（《紫微斗数全书》卷三 L247 廉贞答曰剩句，B2795 未覆盖部分）：
 *   「遇祿存主富貴」「限逢巨門於陷地，則是非起於官司」「遇武曲於受制之鄉，恐木壓蛇傷」
 *   「同火曜於陷空之地，主投河自縊」「破軍與日月以濟行，目疾而不免」「在身命為次桃花」。
 * 安星事实修正：①廉贞武曲永不同宫（相差四宫）→「遇武曲」取三方四正会照；
 *   ②廉贞与巨门仅同宫于寅申→「陷地」取廉巨同宫（@申 廉贞落陷口径）。
 * 廉巨寅申同宫锚在 12 基础盘未现→mock 同构验证（B2789/B2811/B2822 同模式）。
 * 纯注记不改评分（B2626 keyYearTags 家族政策）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianLianzhenSuppTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2823 廉贞答曰补注族', () => {
  it('锁1：源码锚——触发器+六句语证+安星事实注释+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianLianzhenSuppTrigger');
    expect(src).toContain('遇禄存主富贵');
    expect(src).toContain('是非起于官司');
    expect(src).toContain('木压蛇伤');
    expect(src).toContain('投河自缢');
    expect(src).toContain('目疾而不免');
    expect(src).toContain('次桃花');
    expect(src).toContain('廉贞武曲永不同宫');
    expect(src).toContain('keyYearTags.push(...detectLiunianLianzhenSuppTrigger(zhi, chart)); // B2823');
  });

  it('锁2：禄存富贵+木压蛇伤双注并存——1986 丙寅子时盘廉贪右弼天魁空劫@亥，乙亥年（亥宫三方会武曲）', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    const tags = detectLiunianLianzhenSuppTrigger('乙亥', chart);
    expect(tags.some((t) => t.includes('遇禄存主富贵'))).toBe(true);
    expect(tags.some((t) => t.includes('木压蛇伤'))).toBe(true);
  });

  it('锁3：次桃花——1984 甲子辰时盘廉破红鸾羊劫@卯，丁卯年次桃花注', () => {
    const chart = buildChart(1984, 5, 20, '甲', '子', 4);
    const tags = detectLiunianLianzhenSuppTrigger('丁卯', chart);
    expect(tags.some((t) => t.includes('次桃花'))).toBe(true);
  });

  it('锁4：投河自缢——1990 庚午辰时盘廉七杀陀铃空@未，辛未年火曜陷空注', () => {
    const chart = buildChart(1990, 7, 14, '庚', '午', 4);
    const tags = detectLiunianLianzhenSuppTrigger('辛未', chart);
    expect(tags.some((t) => t.includes('投河自缢'))).toBe(true);
  });

  it('锁5：巨门陷地官司 mock 同构锁——廉贞巨门@申（安星可达真盘 12 基础盘未现），mock 验证官司分支', () => {
    const ld = solarToLunarAccurate(new Date(1986, 1, 8));
    const base = calculateZiweiChart({ lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day, hour: 0, yearGan: '丙', yearZhi: '寅', gender: 'male' });
    const palaces = base.palaces.map((p: any, i: number) => {
      if (i === 8) return { ...p, mainStars: ['廉贞', '巨门'] }; // 申=idx8
      return { ...p };
    });
    const mock = { ...base, palaces } as unknown as ZiweiChart;
    const tags = detectLiunianLianzhenSuppTrigger('戊申', mock);
    expect(tags.some((t) => t.includes('是非起于官司'))).toBe(true);
  });
});
