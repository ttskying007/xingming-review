/**
 * B309 农历闰月转换修复对拍（lunarToSolarAccurate 闰月偏移缺陷 + 融合层紫微闰月区间）
 *
 * 缺陷（B309 紫微流月审计实证，探针铁证）：
 *   lunarToSolarAccurate 累计偏移只累加平月天数、不跨过闰月——闰月年所有 m > leap
 *   的平月日期整体提前 29-30 天（实测：2025 平七月初一错报 2025-07-25=闰六初一，
 *   真值 2025-08-23；全年 solar↔lunar 往返 2025 年 131/365 天破裂、2023 年 256/365）。
 *   影响面：BirthInputForm 农历直录生日回转（闰月年闰月后出生者排盘错位）+
 *   event_fusion.monthIntervalOf 紫微分支区间。
 *
 * 修复：
 *   ①lunar_calendar.ts 循环内 m === leap 时跨过闰月天数；
 *   ②event_fusion 紫微闰年区间按中州派 split 切分（斗君诀无闰月明文，developer_note：
 *     流月无第 13 盘，闰月段上半归本月/下半归下月，切点 = 闰月初一 + ceil(闰月天数/2)），
 *     十二月序区间并集覆盖全农历年无缺口。
 */
import { describe, it, expect } from 'vitest';
import {
  lunarToSolarAccurate, solarToLunarAccurate, getLeapMonth, getLeapMonthDays,
} from '../../src/engine/utils/lunar_calendar';
import { fuseEvents, monthIntervalOf, describeWindowMonth } from '../../src/engine/cross_system/event_fusion';
import type { EventWindow } from '../../src/engine/types';

const DAY = 86400000;

function mkEvent(partial: Partial<EventWindow>): EventWindow {
  return {
    eventType: 'MARRIAGE_FORMATION',
    year: 2026,
    month: 8,
    probability: 0.6,
    confidence: 0.7,
    age: 30,
    condition: '测试',
    evidence: ['证据'],
    sourceSystems: ['bazi'],
    systemDetails: [{ system: 'bazi', probability: 0.6, confidence: 0.7, basis: ['测试'], detail: '测试' }],
    ...partial,
  } as EventWindow;
}

describe('B309 lunarToSolarAccurate 闰月年真值锚点', () => {
  it('2025（闰六月）：平七月初一=08-23、八月初一=09-22、十二月初一=2026-01-19', () => {
    expect(getLeapMonth(2025)).toBe(6);
    const m7 = lunarToSolarAccurate(2025, 7, 1, false)!;
    expect([m7.getUTCFullYear(), m7.getUTCMonth() + 1, m7.getUTCDate()]).toEqual([2025, 8, 23]);
    const m8 = lunarToSolarAccurate(2025, 8, 1, false)!;
    expect([m8.getUTCFullYear(), m8.getUTCMonth() + 1, m8.getUTCDate()]).toEqual([2025, 9, 22]);
    const m12 = lunarToSolarAccurate(2025, 12, 1, false)!;
    expect([m12.getUTCFullYear(), m12.getUTCMonth() + 1, m12.getUTCDate()]).toEqual([2026, 1, 19]);
  });

  it('2025 闰六月初一=07-25；2023（闰二月）三月初一=04-20；2026（无闰）正月初一=02-17', () => {
    const leap6 = lunarToSolarAccurate(2025, 6, 1, true)!;
    expect([leap6.getUTCFullYear(), leap6.getUTCMonth() + 1, leap6.getUTCDate()]).toEqual([2025, 7, 25]);
    expect(getLeapMonth(2023)).toBe(2);
    const m3 = lunarToSolarAccurate(2023, 3, 1, false)!;
    expect([m3.getUTCFullYear(), m3.getUTCMonth() + 1, m3.getUTCDate()]).toEqual([2023, 4, 20]);
    expect(getLeapMonth(2026)).toBe(0);
    const cny26 = lunarToSolarAccurate(2026, 1, 1, false)!;
    expect([cny26.getUTCFullYear(), cny26.getUTCMonth() + 1, cny26.getUTCDate()]).toEqual([2026, 2, 17]);
  });

  it('闰月年全年 solar↔lunar 往返闭合（2020/2023/2025/2028 零失败）', () => {
    for (const y of [2020, 2023, 2025, 2028]) {
      let fails = 0;
      for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += DAY) {
        const l = solarToLunarAccurate(new Date(t));
        const back = lunarToSolarAccurate(l.year, l.month, l.day, l.isLeap);
        if (!back || back.getTime() !== t) fails++;
      }
      expect(fails, `${y} 往返失败天数`).toBe(0);
    }
  });

  it('非闰月年回归：2026 全年往返闭合', () => {
    let fails = 0;
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += DAY) {
      const l = solarToLunarAccurate(new Date(t));
      const back = lunarToSolarAccurate(l.year, l.month, l.day, l.isLeap);
      if (!back || back.getTime() !== t) fails++;
    }
    expect(fails).toBe(0);
  });
});

describe('B309 monthIntervalOf 紫微闰月年 split 切分', () => {
  it('2025（闰六月）：月6=[六月初一, 闰六切点)、月7=[切点, 八月初一)，切点=闰六初一+15天', () => {
    const leapDays = getLeapMonthDays(2025); // 29
    expect(leapDays).toBe(29);
    const cut = Date.UTC(2025, 6, 25) + Math.ceil(29 / 2) * DAY; // 08-09
    const m6 = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 6 }))!;
    expect(m6.startMs).toBe(Date.UTC(2025, 5, 25));
    expect(m6.endMs).toBe(cut);
    const m7 = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 7 }))!;
    expect(m7.startMs).toBe(cut);
    expect(m7.endMs).toBe(Date.UTC(2025, 8, 22)); // 八月初一
  });

  it('闰月年前月序不受影响：月5=[五月初一, 六月初一)', () => {
    const m5 = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 5 }))!;
    expect(m5.startMs).toBe(Date.UTC(2025, 4, 27));
    expect(m5.endMs).toBe(Date.UTC(2025, 5, 25));
  });

  it('十二个月序区间连续无缺口，并集覆盖全农历年（正月初一→次年正月初一）', () => {
    let unionStart = Infinity;
    let unionEnd = -Infinity;
    for (let m = 1; m <= 12; m++) {
      const iv = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: m }))!;
      unionStart = Math.min(unionStart, iv.startMs);
      unionEnd = Math.max(unionEnd, iv.endMs);
      if (m > 1) {
        const prev = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: m - 1 }))!;
        expect(iv.startMs).toBe(prev.endMs);
      }
    }
    const cny = lunarToSolarAccurate(2025, 1, 1, false)!;
    const cnyNext = lunarToSolarAccurate(2026, 1, 1, false)!;
    expect(unionStart).toBe(cny.getTime());
    expect(unionEnd).toBe(cnyNext.getTime());
  });

  it('非闰月年回归：2026 月1=[正月初一, 二月初一) 不受影响', () => {
    const m1 = monthIntervalOf(mkEvent({ sourceSystems: ['ziwei'], year: 2026, month: 1 }))!;
    expect(m1.startMs).toBe(Date.UTC(2026, 1, 17));
    expect(m1.endMs).toBe(Date.UTC(2026, 2, 19));
  });

  it('describeWindowMonth 闰月诚实化标注', () => {
    expect(describeWindowMonth(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 6 })))
      .toBe('农历6月（含闰6月上半）');
    expect(describeWindowMonth(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 7 })))
      .toBe('农历7月（含闰6月下半）');
    expect(describeWindowMonth(mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 8 })))
      .toBe('农历8月');
    expect(describeWindowMonth(mkEvent({ sourceSystems: ['ziwei'], year: 2026, month: 6 })))
      .toBe('农历6月');
  });
});

describe('B309 融合层跨系互证闭合（闰月段不再漏印证）', () => {
  it('七政闰六七月窗与紫微月6/月7 split 切分区间互证（修复前月7漏印证）', () => {
    // 七政 2025-07 = [07-01, 08-01) ⊂ 紫微月6 [06-25, 08-09)：重叠 31/31 → 印证
    const july = fuseEvents([
      mkEvent({ sourceSystems: ['qizheng'], year: 2025, month: 7, probability: 0.62 }),
      mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 6, probability: 0.6 }),
    ], { familyCooldown: false });
    expect(july).toHaveLength(1);
    expect(july[0].crossValidation).toBe('primary');

    // 七政 2025-08 = [08-01, 09-01) vs 紫微月7 [08-09, 09-22)：重叠 23/31=74% ≥50% → 印证
    // （修复前紫微月7=[08-23, 09-22)，重叠 8/31=26% <50% 漏印证）
    const aug = fuseEvents([
      mkEvent({ sourceSystems: ['qizheng'], year: 2025, month: 8, probability: 0.62 }),
      mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 7, probability: 0.6 }),
    ], { familyCooldown: false });
    expect(aug).toHaveLength(1);
    expect(aug[0].crossValidation).toBe('primary');
  });

  it('真实同段边缘仍不互证：七政 2025-05 与紫微月7 无重叠', () => {
    const r = fuseEvents([
      mkEvent({ sourceSystems: ['qizheng'], year: 2025, month: 5, probability: 0.62 }),
      mkEvent({ sourceSystems: ['ziwei'], year: 2025, month: 7, probability: 0.6 }),
    ], { familyCooldown: false });
    expect(r).toHaveLength(2);
  });
});
