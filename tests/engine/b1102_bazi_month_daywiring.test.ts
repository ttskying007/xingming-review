/**
 * B1102 永久测试：八字月窗日层接线（calculateBaziDayWindows 死代码复活）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');
const chart = calculateBazi('1990-08-20 12:00', 120.15, 30.28, 'Asia/Shanghai', '女', false) as never;

describe('B1102 八字月窗日层接线', () => {
  it('月窗 monthDay 落在 1..30、dayWindow=3；evidence 含流日应期窗依据（有敏感窗时）', () => {
    const r = analyzeBaziMonthlyEvents({ chart, birthYear: 1990, year: 2024, dayunGanZhi: '', sex: 'female' });
    const wins = (r as { yearlyWindows?: unknown[] }).yearlyWindows ?? [];
    const list = Array.isArray(wins) ? wins : [];
    expect(list.length).toBeGreaterThan(0);
    let nDay = 0;
    for (const w of list as Array<{ monthDay?: number; dayWindow?: number; evidence?: string[] }>) {
      if (w.monthDay != null) {
        expect(w.monthDay).toBeGreaterThanOrEqual(4); // 窗中心 ≥ startDay+3 下限 4（day≥1+3）
        expect(w.monthDay).toBeLessThanOrEqual(27);    // ≤ 30-3
        expect(w.dayWindow).toBe(3);
        expect((w.evidence ?? []).some((e) => e.includes('流日应期窗'))).toBe(true);
        nDay++;
      }
    }
    expect(nDay).toBeGreaterThan(0); // 判别力：至少部分月窗有日层锚
  });

  it('接线锁：月事件引擎调用 calculateBaziDayWindows（死代码复活）', () => {
    const src = read('src/engine/bazi/bazi_monthly_event_engine.ts');
    expect(src).toContain("calculateBaziDayWindows(ctx)");
    expect(src).toContain('流日应期窗');
  });
});
