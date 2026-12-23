/**
 * B1118 永久测试：大运交接年事件窗连续性守门（B1118 探针结论固化）
 *
 * B1118 探针（案例 A 2011-2026 逐年）：交运年 2013 窗=5、2023 窗=3，
 * 均落全期自然波动带（2-9）内——大运干支切换无断崖/翻倍伪影；紫微侧
 * （buildZiweiMonthlyEvents 内部按 age 切大限）恒 3 窗/年，平稳。
 * B550 锁大运结构、B1045 锁年龄轴语义、B685 锁起运法——本锁补齐
 * 「交接年事件窗行为连续性」缺口。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { getBaziEventWindows } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { buildZiweiMonthlyEvents, ziweiReportToEventWindows } from '../../src/engine/ziwei/ziwei_monthly_event.ts';

describe('B1118 大运交接年事件窗连续性守门', () => {
  const baziA = calculateBazi('1984-12-10 10:00', 116.4, 39.9, 'Asia/Shanghai', '男', false) as never;
  const zwA = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 10, lunarDay: 19, hour: 5, yearGan: '甲', yearZhi: '子', gender: 'male', ziweiMode: 'sanhe' }) as never;

  it('八字交运年窗数落自然波动带（2013 ∈ [2,8]、2023 ∈ [1,7]），非 0 非翻倍', () => {
    const w2013 = (getBaziEventWindows(baziA, 1984, 2013, undefined, undefined, 'male') as any[]).length;
    const w2023 = (getBaziEventWindows(baziA, 1984, 2023, undefined, undefined, 'male') as any[]).length;
    expect(w2013).toBeGreaterThanOrEqual(2);
    expect(w2013).toBeLessThanOrEqual(8);
    expect(w2023).toBeGreaterThanOrEqual(1);
    expect(w2023).toBeLessThanOrEqual(7);
  });

  it('八字交运年大运干支确已切换（2013=己卯 / 2023=庚辰）', () => {
    const lucks = (baziA as any).majorLucks as Array<{ startYear: number; ganzhi: string }>;
    const dy = (y: number) => lucks.find((l) => l.startYear <= y && y < l.startYear + 10)?.ganzhi;
    expect(dy(2013)).toBe('己卯');
    expect(dy(2023)).toBe('庚辰');
  });

  it('紫微侧大限切换平稳（2013/2023 月层窗数 ∈ [1,6]）', () => {
    for (const y of [2013, 2023]) {
      const rep = buildZiweiMonthlyEvents(zwA, y) as never;
      const wins = ziweiReportToEventWindows(rep, 1984, zwA) as any[];
      expect(wins.length).toBeGreaterThanOrEqual(1);
      expect(wins.length).toBeLessThanOrEqual(6);
    }
  });
});
