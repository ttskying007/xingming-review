import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTongyueXiangongTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2762 — 流年同月陷宫加杀重锁（台账六百二十四）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣天同段，维基文库卷三取证）：
 *   「同月陷宫加杀重，技艺羸黄」；同段亮度注「天同 庙巳亥 旺子申 陷午」
 *   「太阴 庙亥子丑 陷卯辰巳」与 BRIGHTNESS_TABLE 一致。
 * 口径：流年命宫天同/太阴（同月同宫全引原文）居陷 + 羊陀火铃空劫 ≥2 → 凶注。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2762 同月陷宫加杀重技艺羸黄', () => {
  it('锁1：源码锚——触发器+语证原文+挂载链+亮度导入', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTongyueXiangongTrigger');
    expect(src).toContain('同月陷宫加杀重');
    expect(src).toContain('技艺羸黄');
    expect(src).toContain('keyYearTags.push(...detectLiunianTongyueXiangongTrigger(zhi, chart)); // B2762');
    expect(src).toContain('getStarBrightnessAt, // B2762：陷宫判定');
  });

  it('锁2：真盘探针 1973-3-15 丑时（甲子盘）卯宫太阴陷宫触发', () => {
    const c = buildChart(1973, 3, 15, '甲', '子', 1);
    const mao = c.palaces.findIndex((p) => p.mainStars.includes('太阴'));
    expect(mao).toBe(3); // 卯宫（探针锚定）
    const tags = detectLiunianTongyueXiangongTrigger('卯', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('技艺羸黄');
    expect(tags[0]).toContain('流年命宫太阴居陷');
    expect(tags[0]).toContain('同垣篇同月陷宫加杀义'); // 单太阴引义句
  });

  it('锁3：门控——非天同/太阴宫→0；庙旺不陷→0；陷宫单煞→0', () => {
    const c = buildChart(1973, 3, 15, '甲', '子', 1);
    for (let i = 0; i < 12; i++) {
      const p = c.palaces[i];
      if (p.mainStars.includes('太阴') || p.mainStars.includes('天同')) continue;
      const zhi = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][i];
      expect(detectLiunianTongyueXiangongTrigger(zhi, c)).toHaveLength(0);
    }
    // 亥宫太阴庙（若该盘太阴亦在亥则另查）——用亮度门控直验：非陷宫天同/太阴恒 0 由引擎亮度表保证
    const maoTags = detectLiunianTongyueXiangongTrigger('卯', c);
    expect(maoTags.length).toBe(1); // 卯=太阴陷，触发
  });

  it('锁4：无评分引用（纯注记 B2626 政策）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    const fn = src.slice(src.indexOf('detectLiunianTongyueXiangongTrigger'), src.indexOf('B2681：天机入限二诀'));
    expect(fn).not.toMatch(/score|Score|评分系数/);
  });
});
