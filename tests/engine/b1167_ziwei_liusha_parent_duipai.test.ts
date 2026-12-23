/**
 * B1167 永久锁：紫微 zw-parent-003「流年羊陀坐本命父母宫」真值对拍。
 *
 * ① 语证：《紫微斗数全书》「凶星会于父母迁移，刑伤产室」「陀耗囚之星守父母之躔，决然破祖刑伤」
 *   （归纳体例）；流羊陀安法据卷二安流禄流羊流陀诀（B368 已锚定逐字）。
 * ② 对拍真值（案例 C 毛泽东 1893-12-26，维基带注核证）：
 *   - 本命父母宫=酉（天机巨门）；流年化忌三年均不落酉 → zw-parent-002 维度单一（B1167 根因）。
 *   - 庚年流羊在酉=父母宫 → 1920 庚申（父毛贻昌 1920-01-23 卒）✓、1930 庚午（妻杨开慧
 *     1930-11-14 卒，配偶亡故以尊长刑伤域触发）✓ 双命中。
 *   - 1919 母卒：紫微三维度（化忌/冲照/流羊陀）均无经典信号 → FN 诚实保留（八字 kinship_10 已召回）。
 *   - FP 定量：毛例 1894-1943 触发集 {1900,1910,1920,1930}（全部庚年，流羊 10 干循环）→ TP2/FP2，0.42 概率信号。
 * ③ 结构：新 trigger 型 liuShaIntoNatal（年层锚，无本命煞前提）；yearAnchored 契约与
 *   B375 慢性禁令（实测 max 活跃年 8 << 39）一致。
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

function parentRuleYears(chart: ReturnType<typeof calculateZiweiChart>, years: number[]): number[] {
  const hits: number[] = [];
  for (const year of years) {
    const rep = buildZiweiMonthlyEvents(chart, year);
    const wins = ziweiReportToEventWindows(rep, year, chart);
    if (wins.some((w) => JSON.stringify(w).includes('zw-parent-003'))) hits.push(year);
  }
  return hits;
}

describe('B1167 zw-parent-003 流年羊陀坐本命父母宫', () => {
  it('① 语证锚点：凶星会父母宫刑伤两条归纳句在证（维基文库本）', () => {
    const txt = readFileSync('docs/gj/txt/ziwei_quanshu_wikisource.txt', 'utf-8');
    expect(txt.includes('會於父母遷移，刑傷破祖') || txt.includes('凶星会于父母迁移，刑伤产室')).toBe(true);
    expect(txt.includes('陀耗囚之星守父母之纏') || txt.includes('陀耗囚之星守父母之躔')).toBe(true);
  });

  it('② 规则注册：zw-parent-003 PARENT_EVENT 0.42 yearAnchored + liuShaIntoNatal trigger', () => {
    const r = ZIWEI_EVENT_RULES.find((x) => x.id === 'zw-parent-003');
    expect(r).toBeDefined();
    expect(r!.eventType).toBe('PARENT_EVENT');
    expect(r!.baseProb).toBe(0.42);
    expect(r!.yearAnchored).toBe(true);
    expect(r!.triggers[0].type).toBe('liuShaIntoNatal');
  });

  it('③ 毛例真值：1920（父卒）/1930（妻卒）触发；1919（母卒）FN 诚实保留', () => {
    const hits = parentRuleYears(MAO_CHART, [1919, 1920, 1930]);
    expect(hits).toContain(1920);
    expect(hits).toContain(1930);
    expect(hits).not.toContain(1919); // 紫微无经典信号，八字 kinship_10 补位（B1166）
  });

  it('④ FP 定量：毛例 1894-1943 触发集恰为 {1900,1910,1920,1930,1940}（庚年流羊循环；B1242 窗级多宫强度后 1940 庚辰恢复，同循环成员）', () => {
    const hits = parentRuleYears(MAO_CHART, Array.from({ length: 50 }, (_, i) => 1894 + i));
    expect(hits.sort()).toEqual([1900, 1910, 1920, 1930, 1940]);
  });

  it('⑤ 台账存档：B1167 已登记', () => {
    const led = readFileSync(new URL('../../docs/问题发现台账.md', import.meta.url), 'utf-8');
    expect(led).toContain('B1167');
  });
});
