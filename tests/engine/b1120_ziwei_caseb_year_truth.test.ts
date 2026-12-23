/**
 * B1120 永久测试：紫微月层案例 B 2023/2024 真值对拍（B1109 紫微侧补齐）
 *
 * 真值（docs/真实命例事件清单.md）：2023 外婆去世 / 2024 结婚+生子。
 * B1120 探针结论：
 * ① 2024 MARRIAGE_FORMATION（p≈0.69）+ BIRTH_SIGNAL（p≈0.70）双域命中
 *    ——三系年层对拍中召回最强（month:undefined 为 B1079 用户拍板契约）；
 *    【B1450 修复】B1422/B1424 静态引动收窄曾误杀案例 B 2024 婚窗（甲干吉化不落
 *    夫妻域戌）→ isStaticYearActivated 补婚域流年宫动应期通道：流年支坐/冲本命
 *    夫妻宫（辰冲戌），12 年轮转有年区分信号，真值召回恢复；
 * ② 2023 无长辈域窗（zw-parent-001 为 staticChartBasis 静态质地，案例 B
 *    盘面未触发）；
 * ③ 祖辈（外婆）域跨系缺口：本地古籍库（docs/gj/txt 94 文件）检索
 *    外婆/祖辈流年起例无命中（均风水停葬/典故语境）→ 无据不实装终态
 *    （同 B1100/B1108 先例，红线 4）。
 */
import { describe, it, expect } from 'vitest';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event.ts';

function caseBWins(year: number): Array<{ eventType: string; probability: number }> {
  const chart = calculateZiweiChart({ lunarYear: 1991, lunarMonth: 6, lunarDay: 8, hour: 7, yearGan: '辛', yearZhi: '未', gender: 'female', ziweiMode: 'sanhe' }) as never;
  const rep = buildZiweiMonthlyEvents(chart, year) as never;
  return ziweiReportToEventWindows(rep, 1991, chart) as Array<{ eventType: string; probability: number }>;
}

describe('B1120 紫微月层案例 B 真值对拍', () => {
  it('2024 婚+育双域命中（真值结婚+生子）', () => {
    const wins = caseBWins(2024);
    // B1450：婚域流年宫动应期通道（辰冲戌）后婚窗恢复，双域真值命中复锚
    expect(wins.some((w) => w.eventType === 'MARRIAGE_FORMATION' && w.probability > 0.4), 'B1450 宫动补路后婚窗恢复').toBe(true);
    expect(wins.some((w) => w.eventType === 'BIRTH_SIGNAL' && w.probability > 0.4)).toBe(true);
  });

  it('2023 长辈域：PARENT_EVENT 凶向窗在场（B1125 实装 zw-parent-002 召回）', () => {
    // B1125 实装：流年化忌入本命父母宫（癸年贪狼忌恰落案例 B 本命父母宫）
    // ——B1120 时代「无窗缺口 P2」就此关闭；窗为凶向（尊长刑伤）
    const wins = caseBWins(2023);
    const parent = wins.filter((w) => w.eventType === 'PARENT_EVENT');
    expect(parent.length).toBeGreaterThan(0);
    expect(parent.every((w) => w.probability <= 0.5)).toBe(true);
    // 现状分布（B1120 探针）：BIRTH_SIGNAL 仍在场
    expect(wins.some((w) => w.eventType === 'BIRTH_SIGNAL')).toBe(true);
  });
});
