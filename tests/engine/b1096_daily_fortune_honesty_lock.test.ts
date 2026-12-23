/**
 * B1096 永久测试：每日运势诚实化（红线 5——模板采样文本须明示 simulated）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateDailyFortune } from '../../src/engine/fortune_engine.ts';
import { makeZiweiChart } from './fixtures/ziwei_chart_fixture.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

// 最小合法 ZiweiChart 夹具（b1079 同源）
const chart = makeZiweiChart();

describe('B1096 每日运势诚实化', () => {
  it('calculateDailyFortune 返回 simulated=true + disclaimer（非空且含「模板」「非命理推演」）', async () => {
    const f = calculateDailyFortune(chart, new Date('2026-09-17T12:00:00'), 1985);
    expect(f.simulated).toBe(true);
    expect(f.disclaimer).toBeTruthy();
    expect(f.disclaimer).toContain('模板');
    expect(f.disclaimer).toContain('非命理推演');
  });

  it('显示面锁：DailyFortunePanel 渲染 disclaimer（琥珀色警示）', () => {
    const ui = read('src/components/panels/DailyFortunePanel.tsx');
    expect(ui).toContain('dailyFortune.disclaimer');
    const src = read('src/engine/fortune_engine.ts');
    expect(src).toContain('simulated: true');
  });
});
