import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart, getPalaceByName } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianBoshiGuanluTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import { calcLiuNianBoshi } from '../../src/engine/ziwei/ziwei_transit.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2662 — 流年博士十二神×本命官禄宫引动锁（台账 527）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L1475-1476）：
 *   「奏书博士并官禄，以长乎吉祥；力士将军与青龙，以显其威福」
 * 安位：calcLiuNianBoshi（B1286 同法——流年干禄存起博士，阳男阴女顺行/阴男阳女逆行）。
 * 诚实化：纯注记不改评分；飞廉/伏兵/官府/喜神/小耗/大耗/病符无官禄宫赋文不入格。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: 'female',
  });
}

describe('B2662 流年博士十二神×官禄宫引动', () => {
  it('锁1：吉神奏书入本命官禄宫→「以长乎吉祥」（1972-04-08 丑时盘 官禄@午 流年壬 探针实测）', () => {
    const c = buildChart(1972, 4, 8, '壬', '子', 1);
    const gl = getPalaceByName(c, '官禄');
    expect(gl).toBeDefined();
    expect(gl!.dizhi).toBe('午');
    const boshi = calcLiuNianBoshi('壬', 'female');
    expect(boshi['奏书']).toBe(c.palaces.indexOf(gl!));
    const hits = detectLiunianBoshiGuanluTrigger('壬', 'female', c);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain('奏书入本命官禄宫');
    expect(hits[0]).toContain('以长乎吉祥');
  });

  it('锁2：威福星将军入本命官禄宫→「以显其威福」（1990-07-14 巳时盘 官禄@辰 流年庚 探针实测）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 6);
    const gl = getPalaceByName(c, '官禄');
    expect(gl!.dizhi).toBe('辰');
    const boshi = calcLiuNianBoshi('庚', 'female');
    expect(boshi['将军']).toBe(c.palaces.indexOf(gl!));
    const hits = detectLiunianBoshiGuanluTrigger('庚', 'female', c);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toContain('将军入本命官禄宫');
    expect(hits[0]).toContain('以显其威福');
  });

  it('锁3：无吉神/威福星入官禄之年→零注记（诚实不臆造）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 6);
    // 找一个官禄宫无奏书/博士/力士/将军/青龙的流年干
    const glIdx = c.palaces.indexOf(getPalaceByName(c, '官禄')!);
    const quiet = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'].filter((gan) => {
      const b = calcLiuNianBoshi(gan, 'female');
      return !['奏书', '博士', '力士', '将军', '青龙'].some((s) => b[s] === glIdx);
    });
    expect(quiet.length).toBeGreaterThan(0);
    for (const gan of quiet) {
      expect(detectLiunianBoshiGuanluTrigger(gan, 'female', c)).toHaveLength(0);
    }
  });

  it('锁4：源码锚——两条语证逐字+接线+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('奏书博士并官禄，以长乎吉祥');
    expect(src).toContain('力士将军与青龙，以显其威福');
    expect(src).toContain('B2662：流年博士十二神×本命官禄宫引动注记');
    expect(src).toContain('detectLiunianBoshiGuanluTrigger(gan, chart.gender');
    // 诚实登记行
    expect(src).toContain('无官禄宫赋文逐字句，不入格不臆造');
  });
});
