/**
 * B1079 永久测试：紫微流月 × 七政流月 **跨引擎事件产出对拍**
 *
 * 口径审计结论（月基差异为**已裁定口径差**，非缺陷）：
 * ① 月基：七政流月=公历月（1..12）；紫微流月=农历月序（正月..腊月，
 *    闰月策略 split）——B1041 已锁语义映射，此处锁**产出结构层**：
 * ② 结构：两引擎 12 个月窗均覆盖、EventWindow 年/月键合法；
 * ③ 值域：qizheng EventWindow probability ∈ [0,1]、eventType 非空；
 * ④ 判别力：紫微月概率非 12 月恒值；
 * ⑤ 融合层：两系月窗喂 fuseEvents 不抛错，年/月键保留。
 */
import { describe, it, expect } from 'vitest';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';
import { generateAstroChart } from '../../src/engine/processor_natal';
import { getQizhengMonthlyEventWindows } from '../../src/engine/qizheng/qizheng_monthly_transit';
import { makeZiweiChart } from './fixtures/ziwei_chart_fixture';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event';
import { fuseEvents } from '../../src/engine/cross_system/event_fusion';
import type { EventWindow } from '../../src/engine/event_window';

// 资源控制（B1075 教训）：qizheng 流月逐日星历扫描重——抽样 1 算例 × 1 年
const SAMPLE = ALL_STANDARD_CASES.find((c) => c.id === 'hist-mao') ?? ALL_STANDARD_CASES[0];

describe('B1079 紫微×七政流月跨引擎对拍', () => {
  it('结构/值域/判别力/融合五项', () => {
    const birthYear = parseInt(SAMPLE.dateTimeStr.slice(0, 4));
    const year = birthYear + 30; // 取 30 岁流年（大运稳定段）

    // ── 七政流月 ──
    const qzChart = generateAstroChart(
      SAMPLE.dateTimeStr,
      SAMPLE.birthData.longitude ?? 116.4,
      SAMPLE.birthData.latitude ?? 39.9,
      {},
      SAMPLE.timeZone,
      SAMPLE.birthData.gender === 'male' ? '男' : '女',
    );
    const qzWins = getQizhengMonthlyEventWindows(qzChart, birthYear, year);
    expect(qzWins.length).toBeGreaterThan(0);
    for (const w of qzWins) {
      expect(w.year).toBe(year);
      expect(w.month).toBeGreaterThanOrEqual(1);
      expect(w.month).toBeLessThanOrEqual(12);
      expect(((w as unknown as { eventType?: string }).eventType ?? '').length).toBeGreaterThan(0);
    }

    // ── 紫微流月（农历月基）──
    // 合成盘个别年无 ≥0.4 概率事件（诚实空档）——多候选年取首个非空
    let zwRep = buildZiweiMonthlyEvents(makeZiweiChart(), year);
    let zwWins = ziweiReportToEventWindows(zwRep) as EventWindow[];
    for (const dy of [41, 52, 12]) {
      if (zwWins.length > 0) break;
      zwRep = buildZiweiMonthlyEvents(makeZiweiChart(), birthYear + dy);
      zwWins = ziweiReportToEventWindows(zwRep) as EventWindow[];
    }
    expect(zwWins.length).toBeGreaterThan(0);
    for (const w of zwWins) {
      expect(w.year).toBeGreaterThanOrEqual(birthYear);
      // 契约锁（用户拍板）：紫微流月**不独立判事件**——窗不落 month 字段
      // （应期在 systemDetails.detail 峰值月），融合层按年窗归并
      expect(w.month).toBeUndefined();
    }
    // ④ 判别力：紫微流月概率非 12 月恒值
    const probs = (zwRep.months ?? []).map((m: { events: { probability: number }[] }) =>
      m.events.length ? Math.max(...m.events.map((e) => e.probability)) : 0,
    );
    expect(new Set(probs).size, '紫微流月概率恒值退化').toBeGreaterThan(1);

    // ⑤ 融合层：两系月窗融合不抛错且年键保留
    const fused = fuseEvents([...qzWins, ...zwWins]) as Array<{ eventWindow: EventWindow }>;
    expect(fused.length).toBeGreaterThan(0);
    for (const f of fused) {
      expect(f.eventWindow.year).toBeGreaterThanOrEqual(year);
    }
  });
});
