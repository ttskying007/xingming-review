/**
 * B1041 永久测试：三系**月基**跨系对齐（紫微流月 = 农历月，与八字节气月并存）
 *
 * 审计背景：三系「月」的口径**本就不同**——
 *   · 八字：**节气月序**（1=寅月立春起，月以十二节换，B961 语义勘正）
 *   · 紫微：**农历月序**（1=正月初一，农历年轴；流月干 = 流年干五虎遁，四化用流年干——学校选择，源码头注已诚实标注）
 *   · 七政：**公历年整**口径（B514 裁定：流年层为整年聚合，无参照日）
 *
 * 融合层不得按「月序数字」直接比较，必须各自转**真实时间区间**后再判重叠。
 * 本测试锁定 `monthIntervalOf` 对三系的处理，特别是：
 *   · 八字 → 节气边界（精确历元）；
 *   · 紫微 → 农历月（`lunarToSolarAccurate`）+ **闰月策略**（split / solar_term / next，B309/B963）；
 *   · 缺省策略保持 `split`（存量行为不变）。
 */
import { describe, it, expect } from 'vitest';
import { monthIntervalOf } from '../../src/engine/cross_system/event_fusion.ts';
import type { EventWindow } from '../../src/engine/event_window.ts';

/** 构造最小 EventWindow（仅需 sourceSystems/year/month[/leapStrategy]） */
function win(sourceSystem: string, year: number, month: number, leapStrategy?: string): EventWindow {
  return {
    id: `t-${sourceSystem}-${year}-${month}`,
    year,
    month,
    sourceSystems: [sourceSystem],
    eventTypes: [],
    ...(leapStrategy ? { leapStrategy } : {}),
  } as unknown as EventWindow;
}

describe('B1041 三系月基跨系对齐', () => {
  it('七政：公历月区间（该月起止自然月）', () => {
    const iv = monthIntervalOf(win('qizheng', 2025, 3));
    expect(iv).not.toBeNull();
    expect(new Date(iv!.startMs).toISOString().slice(0, 10)).toBe('2025-03-01');
    expect(new Date(iv!.endMs).toISOString().slice(0, 10)).toBe('2025-04-01');
  });

  it('八字：按**节气**切月（寅月起立春，非公历 1 日）', () => {
    // 2025 寅月（month=1）：立春 ≈ 2025-02-03 → 惊蛰 ≈ 2025-03-05
    const iv = monthIntervalOf(win('bazi', 2025, 1));
    expect(iv).not.toBeNull();
    const s = new Date(iv!.startMs).toISOString().slice(0, 10);
    const e = new Date(iv!.endMs).toISOString().slice(0, 10);
    expect(s).not.toBe('2025-01-01'); // 绝非公历月
    expect(s >= '2025-02-01' && s <= '2025-02-05').toBe(true); // 立春窗
    expect(e > s).toBe(true);
    // 丑月（12）跨年：止于次年立春
    const chou = monthIntervalOf(win('bazi', 2025, 12));
    expect(chou).not.toBeNull();
    expect(new Date(chou!.endMs).getUTCFullYear()).toBe(2026);
  });

  it('紫微：农历月区间（正月起于农历初一附近，非公历 1 日）', () => {
    const iv = monthIntervalOf(win('ziwei', 2025, 1));
    expect(iv).not.toBeNull();
    const s = new Date(iv!.startMs).toISOString().slice(0, 10);
    // 2025 正月初一 = 2025-01-29
    expect(s).toBe('2025-01-29');
    // 时长约 29-30 天
    const days = (iv!.endMs - iv!.startMs) / 86400000;
    expect(days).toBeGreaterThanOrEqual(29);
    expect(days).toBeLessThanOrEqual(31);
  });

  it('紫微：闰月策略三分支互异且缺省保持 split（存量行为不变）', () => {
    // 2025 年闰六月
    const split = monthIntervalOf(win('ziwei', 2025, 6, 'split'));
    const solarTerm = monthIntervalOf(win('ziwei', 2025, 6, 'solar_term'));
    const next = monthIntervalOf(win('ziwei', 2025, 6, 'next'));
    const def = monthIntervalOf(win('ziwei', 2025, 6));
    expect(split).not.toBeNull();
    expect(solarTerm).not.toBeNull();
    expect(next).not.toBeNull();
    // 缺省 = split（同一结果）
    expect(def!.startMs).toBe(split!.startMs);
    expect(def!.endMs).toBe(split!.endMs);
    // next（整月归下月）应使本月窗**提前结束**（止于闰月初一）
    expect(next!.endMs).toBeLessThan(split!.endMs);
  });

  it('同一年同一月序，三系区间**互不相同**（证明不可按数字直接比较）', () => {
    const b = monthIntervalOf(win('bazi', 2025, 1))!;
    const z = monthIntervalOf(win('ziwei', 2025, 1))!;
    const q = monthIntervalOf(win('qizheng', 2025, 1))!;
    expect(b.startMs).not.toBe(z.startMs);
    expect(b.startMs).not.toBe(q.startMs);
    expect(z.startMs).not.toBe(q.startMs);
  });

  it('month 缺省 → null（不产生伪区间）', () => {
    const w = win('bazi', 2025, 1);
    delete (w as { month?: number }).month;
    expect(monthIntervalOf(w)).toBeNull();
  });
});
