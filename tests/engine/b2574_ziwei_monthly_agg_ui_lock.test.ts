/**
 * B2574 锁：紫微流月报告聚合层 UI 出口（差集扫描第 11 轮）
 *
 * 背景：buildZiweiMonthlyEvents 返回 ZiweiMonthlyEventReport 聚合层
 * （compositeScore 月综合分 0-1、yearlySummary 全年事件汇总 hitCount/peakMonth、
 * daxianPalace/liunianMingGongPalace），引擎真实赋值而 ZiweiEventTab 只消费
 * events 事件窗（ziweiReportToEventWindows）——聚合层零消费真缺口。
 *
 * 修复：monthly 模式 EventTimeline 前补「年度聚合条」——12 月综合分迷你柱状图
 * （title 逐月分值）+ yearlySummary top5 事件 pills（title 含峰值概率/命中月数/峰值月）。
 *
 * 锁：①yearlyAgg useMemo 接线 rep.months/rep.yearlySummary；②渲染块柱状+pill；
 * ③引擎聚合层字段存续不回退。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2574 紫微流月聚合层 UI 锁', () => {
  it('yearlyAgg 接线 rep.months.compositeScore+rep.yearlySummary', () => {
    const src = read('src/components/panels/ZiweiEventTab.tsx');
    expect(src).toContain('B2574');
    expect(src).toContain('m.compositeScore');
    expect(src).toContain('rep.yearlySummary.slice(0, 5)');
    expect(src).toContain('sy.hitCount');
    expect(src).toContain('sy.peakMonth');
  });

  it('渲染块：年度聚合条（柱状图+事件 pills）', () => {
    const src = read('src/components/panels/ZiweiEventTab.tsx');
    expect(src).toContain('年流月综合分');
    expect(src).toContain('from-indigo-600 to-sky-400');
    expect(src).toContain('峰值概率');
  });

  it('引擎聚合层字段存续不回退', () => {
    const src = read('src/engine/ziwei/ziwei_monthly_event.ts');
    expect(src).toContain('compositeScore: number');
    expect(src).toContain('hitCount: number');
    expect(src).toContain('peakMonth: number');
    expect(src).toContain('yearlySummary: Array<{');
  });
});
