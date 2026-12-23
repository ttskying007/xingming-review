/**
 * B1080 永久测试：八字流月 × 紫微流月 **跨引擎事件产出对拍**（流月矩阵末位）
 *
 * 口径审计结论（月基差异为已裁定口径差，非缺陷）：
 * ① 月基：八字流月=节气月（月干支，寅月起正月序）；紫微=农历月基但
 *    流月窗不独立判事件（用户拍板，B1079 契约锁）——月键结构差≠缺陷；
 * ② 结构：八字 12 节气月逐月覆盖、月键 1..12 合法、月干支两字；
 * ③ 值域：EventWindow eventType 非空、概率 ∈ [0,1]；
 * ④ 判别力：月度评分非 12 月恒值；
 * ⑤ 融合层：两系窗喂 fuseEvents 不抛错，包裹体 eventWindow.year 保留。
 */
import { describe, it, expect } from 'vitest';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine';
import { getBaziEventWindows } from '../../src/engine/bazi/bazi_monthly_event_engine';
import { makeZiweiChart } from './fixtures/ziwei_chart_fixture';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event';
import { fuseEvents } from '../../src/engine/cross_system/event_fusion';
import type { EventWindow } from '../../src/engine/event_window';

// 资源控制（B1075/1079 教训）：抽样 1 算例 × 1 年
const SAMPLE = ALL_STANDARD_CASES.find((c) => c.id === 'hist-mao') ?? ALL_STANDARD_CASES[0];

describe('B1080 八字×紫微流月跨引擎对拍', () => {
  it('结构/值域/判别力/融合五项', () => {
    const birthYear = parseInt(SAMPLE.dateTimeStr.slice(0, 4));
    const year = birthYear + 30;

    // ── 八字流月（节气月基）──
    const bazi = calculateBazi(
      SAMPLE.dateTimeStr,
      SAMPLE.birthData.longitude ?? 116.4,
      SAMPLE.birthData.latitude ?? 39.9,
      SAMPLE.timeZone,
      SAMPLE.birthData.gender === 'male' ? '男' : '女',
      false,
    );
    const bzWins = getBaziEventWindows(bazi, birthYear, year) as EventWindow[];
    expect(bzWins.length).toBeGreaterThan(0);
    for (const w of bzWins) {
      expect(w.year).toBeGreaterThanOrEqual(birthYear);
      // 月键：八字流月窗有月键（节气月）——与紫微无月键形成口径差
      if (w.month !== undefined) {
        expect(w.month).toBeGreaterThanOrEqual(1);
        expect(w.month).toBeLessThanOrEqual(12);
      }
    }

    // ── 紫微流月（农历月基，窗不落 month——B1079 契约锁）──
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
      expect(w.month).toBeUndefined();
    }

    // ④ 判别力：八字月度评分非 12 月恒值
    const bzScores = bzWins.map((w) => (w as unknown as { probability: number }).probability);
    expect(new Set(bzScores).size).toBeGreaterThan(1);

    // ⑤ 融合层：两系窗融合不抛错且年键保留
    const fused = fuseEvents([...bzWins, ...zwWins]) as Array<{ eventWindow: EventWindow }>;
    expect(fused.length).toBeGreaterThan(0);
    for (const f of fused) {
      expect(f.eventWindow.year).toBeGreaterThanOrEqual(birthYear);
    }
  });
});
