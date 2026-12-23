/**
 * B1093 永久测试：七政月窗首触发日结构化（monthDay 填充 + 时间轴日粒度显示）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ALL_STANDARD_CASES } from '../fixtures/standard_cases.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { getQizhengMonthlyEventWindows } from '../../src/engine/qizheng/qizheng_monthly_transit.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');
const SAMPLE = ALL_STANDARD_CASES.find((c) => c.id === 'hist-mao') ?? ALL_STANDARD_CASES[0];

describe('B1093 七政月窗 monthDay 结构化', () => {
  it('月窗 monthDay = evidence 首触发日（同源一致）且落在当月天数内', () => {
    const birthYear = parseInt(SAMPLE.dateTimeStr.slice(0, 4));
    const year = birthYear + 30;
    const chart = generateAstroChart(
      SAMPLE.dateTimeStr,
      SAMPLE.birthData.longitude ?? 116.4,
      SAMPLE.birthData.latitude ?? 39.9,
      {},
      SAMPLE.timeZone,
      SAMPLE.birthData.gender === 'male' ? '男' : '女',
    );
    const wins = getQizhengMonthlyEventWindows(chart, birthYear, year);
    let n = 0;
    for (const w of wins) {
      const hit = (w.evidence ?? []).find((e) => /流月 \d{4}-\d{2}-\d{2} 首触发/.test(e));
      if (!hit) { expect((w as { monthDay?: number }).monthDay).toBeUndefined(); continue; }
      const d = parseInt(hit.match(/流月 \d{4}-\d{2}-(\d{2})/)![1], 10);
      expect((w as { monthDay?: number }).monthDay).toBe(d); // 与 evidence 同源
      const dim = new Date(Date.UTC(year, w.month!, 0)).getUTCDate();
      expect(d).toBeGreaterThanOrEqual(1);
      expect(d).toBeLessThanOrEqual(dim);
      n++;
    }
    expect(n).toBeGreaterThan(0);
  });

  it('显示面锁：EventTimeline 渲染 monthDay 日粒度（凡新增必显示）', () => {
    const ui = read('src/components/visualizations/EventTimeline.tsx');
    expect(ui).toContain('e.monthDay ? `-${String(e.monthDay).padStart');
    const src = read('src/engine/qizheng/qizheng_monthly_transit.ts');
    expect(src).toContain('monthDay: h.day');
  });
});
