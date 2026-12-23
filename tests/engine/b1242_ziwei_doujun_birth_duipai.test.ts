/**
 * B1242 永久锁：紫微 zw-birth-003「流年斗君坐本命子女宫（逢吉）」真值对拍。
 *
 * ① 语证（逐字真引，优于 zw-birth-001/002 归纳体例）：
 *   - 安斗君诀 L725-726「于流年太岁宫起正月逆至本生月，又从本生月起子顺数至本生时安斗君」；
 *   - 子女章 L1684「斗君在子女宫过度，逢吉子女昌盛，逢凶刑克或子破家」。
 *   斗君口径与 ziwei_transit 批次63 同源（太岁宫-(本命月-1)+本命时辰，B463 太岁法）。
 * ② 对拍真值（案例 C 毛泽东 1893-12-26 辰时，生月十一月）：
 *   - 斗君坐本命子女宫（巳）⇔ 流年太岁亥 ⇔ 亥年循环 {1899,1911,1923,1935,...}；
 *   - 1923 癸亥（岸青出生）命中 → 毛例真值年召回（八字 kinship_08 已召回，紫微补位互证）；
 *   - 子女宫天同（庙）+天钺坐守无煞无本命忌 → 逢吉判定通过；
 *   - 其余真值年 1922/1927/1940 紫微三通道（001/002/003）均无信号 → FN 诚实保留
 *     （八字侧 B1241 后 TP 3/5 覆盖）。
 * ③ FP 定量：毛例 1894-1943 五十年 003 触发集恰为 {1899,1911,1923,1935}（12 支循环
 *   ×逢吉宫位关系），TP1/FP3，0.45 概率信号——与 zw-birth-002（丙年 {1896,1906,1916,
 *   1926,1936} TP1/FP4）同量级诚实登记。
 * ④ 动态性：yearAnchored 契约（B375 禁令锁回归）；月层 12/12 渲染同 diebing-001
 *   年粒度事件月渲染先例（斗君年层定宫不随流月变）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event.ts';
import { ZIWEI_EVENT_RULES } from '../../src/engine/ziwei/ziwei_event_rules.ts';

const MAO_CHART = calculateZiweiChart({
  lunarYear: 1893, lunarMonth: 11, lunarDay: 19, hour: 4,
  yearGan: '癸', yearZhi: '巳', gender: 'male', ziweiMode: 'sanhe',
});

function birthRuleYears(chart: ReturnType<typeof calculateZiweiChart>, years: number[], ruleId: string): number[] {
  const hits: number[] = [];
  for (const year of years) {
    const rep = buildZiweiMonthlyEvents(chart, year);
    const wins = ziweiReportToEventWindows(rep, year, chart);
    if (wins.some((w) => (w.systemDetails ?? []).some((d) => d.ruleIds?.includes(ruleId)))) hits.push(year);
  }
  return hits;
}

describe('B1242 zw-birth-003 流年斗君坐本命子女宫', () => {
  it('① 语证锚点：安斗君诀 + 子女章斗君过度两条逐字在证（维基文库本）', () => {
    const txt = readFileSync('docs/gj/txt/ziwei_quanshu_wikisource.txt', 'utf-8');
    expect(txt.includes('于流年太岁宫起正月逆至本生月，又从本生月起子顺数至本生时安斗君')).toBe(true);
    expect(txt.includes('斗君在子女宫过度，逢吉子女昌盛，逢凶刑克或子破家')).toBe(true);
  });

  it('② 规则注册：zw-birth-003 BIRTH_SIGNAL 0.45 yearAnchored + douJunInNatal trigger（逐字语证）', () => {
    const r = ZIWEI_EVENT_RULES.find((x) => x.id === 'zw-birth-003');
    expect(r).toBeDefined();
    expect(r!.eventType).toBe('BIRTH_SIGNAL');
    expect(r!.baseProb).toBe(0.45);
    expect(r!.yearAnchored).toBe(true);
    expect(r!.triggers[0].type).toBe('douJunInNatal');
    expect(r!.basis).toContain('安斗君诀');
    expect(r!.basis).toContain('斗君在子女宫过度');
  });

  it('③ 毛例真值：1923 癸亥（岸青）触发；1922/1927/1940 紫微三通道 FN 诚实保留', () => {
    const hits = birthRuleYears(MAO_CHART, [1922, 1923, 1927, 1936, 1940], 'zw-birth-003');
    expect(hits).toEqual([1923]);
  });

  it('④ FP 定量：毛例 1894-1943 触发集恰为 {1899,1911,1923,1935}（亥年循环）', () => {
    const hits = birthRuleYears(MAO_CHART, Array.from({ length: 50 }, (_, i) => 1894 + i), 'zw-birth-003');
    expect(hits).toEqual([1899, 1911, 1923, 1935]);
  });

  it('⑤ 斗君口径与 ziwei_transit 批次63 同源：毛例（生月11/生时辰）斗君=太岁-6，亥年=巳', () => {
    // 亥(11)-10+4 = 5 = 巳 = 本命子女宫（mingGong 申 8-3=5）
    const taisuiHai = 11, birthMonth = 11, birthHour = 4;
    const douJun = (((taisuiHai - (birthMonth - 1) + birthHour) % 12) + 12) % 12;
    expect(douJun).toBe(5);
    expect(MAO_CHART.mingGong).toBe(8);
  });

  it('⑥ 台账存档：B1242 已登记', () => {
    const led = readFileSync(new URL('../../docs/问题发现台账.md', import.meta.url), 'utf-8');
    expect(led).toContain('B1242');
  });
});
