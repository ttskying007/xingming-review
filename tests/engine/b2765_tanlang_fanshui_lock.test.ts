import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangFanshuiTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2765 — 流年贪狼泛水桃花/风流彩杖锁（台账六百二十七）
 * 语证锚（《紫微斗数全书》卷三·诸星同垣贪狼段，维基文库卷三取证）：
 *   「贪遇羊陀居亥子，名为泛水桃花」「贪狼陀罗在寅宫，号曰风流彩杖」。
 * 口径：流年命宫贪狼+陀罗同宫；亥/子→泛水桃花（会吉曜缓冲注）；寅→风流彩杖。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'male',
  });
}

describe('B2765 贪狼泛水桃花/风流彩杖', () => {
  it('锁1：源码锚——触发器+双语证原文+挂载链', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('export function detectLiunianTanlangFanshuiTrigger');
    expect(src).toContain('名为泛水桃花');
    expect(src).toContain('号曰风流彩杖');
    expect(src).toContain('keyYearTags.push(...detectLiunianTanlangFanshuiTrigger(zhi, chart)); // B2765');
  });

  it('锁2：真盘探针 1975-3-15 乙卯年子时——寅宫贪狼陀罗→风流彩杖句', () => {
    const c = buildChart(1975, 3, 15, '乙', '卯', 0);
    const yin = c.palaces.findIndex((p) => p.mainStars.includes('贪狼') && p.shaStars.includes('陀罗'));
    expect(yin).toBe(2); // 寅宫（探针锚定）
    const tags = detectLiunianTanlangFanshuiTrigger('寅', c);
    expect(tags.length).toBe(1);
    expect(tags[0]).toContain('风流彩杖');
    expect(tags[0]).toContain('贪狼陀罗在寅宫号曰风流彩杖'); // 语证原文
  });

  it('锁3：门控——非贪狼宫→0；贪狼无陀罗→0；贪狼陀罗非亥子寅→0；泛水桃花吉曜缓冲分支', () => {
    const c = buildChart(1975, 3, 15, '乙', '卯', 0);
    const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
    for (let i = 0; i < 12; i++) {
      const p = c.palaces[i];
      const all = [...p.mainStars, ...p.auxStars, ...p.shaStars, ...p.miscStars];
      const tags = detectLiunianTanlangFanshuiTrigger(ZHI[i], c);
      if (!p.mainStars.includes('贪狼') || !all.includes('陀罗')) {
        expect(tags).toHaveLength(0);
      } else if (!['亥', '子', '寅'].includes(ZHI[i])) {
        expect(tags).toHaveLength(0);
      } else {
        expect(tags.length).toBe(1);
      }
    }
    // 泛水桃花缓冲分支（构造盘不依赖）：直接验证代码路径含吉曜分支锚
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('幸会'); // 吉曜缓冲句锚
  });

  it('锁4：无评分引用（纯注记 B2626 政策）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    const fn = src.slice(src.indexOf('detectLiunianTanlangFanshuiTrigger'), src.indexOf('B2681：天机入限二诀'));
    expect(fn).not.toMatch(/score|Score|评分系数/);
  });
});
