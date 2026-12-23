/**
 * B1107 永久测试：案例 A 2024 月层婚期定位基准（诚实缺口锁）
 *
 * 地面真值（docs/真实命例事件清单.md 案例 A）：2024-12 结婚领证；
 * 相识三位 3-5 月 / 7-9 月交往。
 *
 * 现状（B1107 探针实测）：
 * - 八字月层：2024 仅 1 月 MARRIAGE_FORMATION（早报 11 个月）；
 * - 七政月层：6 月 md=21、7 月 md=1 MARRIAGE_FORMATION（早报 ~5 个月，
 *   7 月窗落「7-9 月交往」真值带内）。
 * - 两系 12 月均无婚窗 → 月层婚期定位召回缺口（P2 登记，红线 4：
 *   补 12 月命中需古籍月令婚期依据，不臆造）。
 * - 年层 2024 MARRIAGE_FORMATION 命中（b1010 golden 已锁）。
 *
 * 本锁固化现状分布：未来若补月令婚期规则致 12 月出现婚窗，应显式
 * 更新本锁并在台账关联新古籍依据。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { getQizhengMonthlyEventWindows } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

interface Win { month?: number; eventType?: string; monthDay?: number }

describe('B1107 案例 A 2024 月层婚期定位基准（诚实缺口锁）', () => {
  const baziChart = calculateBazi('1984-12-10 10:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as never;
  const qzChart = generateAstroChart('1984-12-10 10:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男' as never) as never;

  it('八字月层：2024 婚窗 1 窗（早报现状）；B1187 后窗月收敛至合动应期月 M3', () => {
    const r = analyzeBaziMonthlyEvents({ chart: baziChart, birthYear: 1984, year: 2024, dayunGanZhi: '', sex: 'male' }) as { yearlyWindows?: Win[] };
    const marriage = (r.yearlyWindows ?? []).filter((w) => w.eventType === 'MARRIAGE_FORMATION');
    expect(marriage.length).toBeGreaterThan(0);
    // B1187 应期月收敛：婚期年判据规则 12 流月恒真（旧窗月恒 M1 无信号），收敛至
    // 「合为应期」流月合动月（流月支与流年支同位/六合首月）——实测 M3（申子辰会局应期）。
    expect(marriage.every((w) => w.month === 3)).toBe(true);
  });

  it('七政月层：2024 婚窗集中 6/7 月；7 月窗落「7-9 月交往」真值带；12 月无婚窗（缺口）', () => {
    const wins = getQizhengMonthlyEventWindows(qzChart, 1984, 2024) as Win[];
    const marriage = wins.filter((w) => w.eventType === 'MARRIAGE_FORMATION');
    expect(marriage.length).toBeGreaterThan(0);
    const months = new Set(marriage.map((w) => w.month));
    expect(months.has(6) || months.has(7)).toBe(true);
    expect(months.has(7)).toBe(true);
    // 诚实缺口：12 月无婚窗（真值 2024-12 领证）——补齐须古籍依据
    expect(months.has(12)).toBe(false);
    // 婚窗带结构化日锚（B1093 传承）
    expect(marriage.every((w) => typeof w.monthDay === 'number')).toBe(true);
  });

  it('缺口登记锁：台账含 B1107 月层婚期定位缺口条目', () => {
    const led = readFileSync(new URL('../../docs/问题发现台账.md', import.meta.url), 'utf-8');
    expect(led).toContain('B1107');
    expect(led).toContain('月层婚期定位');
  });
});
