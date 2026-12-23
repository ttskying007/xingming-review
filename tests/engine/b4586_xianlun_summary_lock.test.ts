/**
 * B4586 —— 七政限运神煞摘要（纯函数 + 截断可见 + 不阻断）
 */
import { describe, it, expect } from 'vitest';
import { summarizeFromSteps } from '../../src/engine/qizheng/qizheng_xianlun_report';

describe('B4586 限运神煞摘要', () => {
  it('① 每大限最多 6 条，但 total 保留真实条数（截断可见）', () => {
    const notes = Array.from({ length: 9 }, (_, i) => ({ rule: `R${i}`, verdict: 'v', quote: 'q' }));
    const s = summarizeFromSteps([{ startYear: 2020, endYear: 2029, startAge: 30, endAge: 39, ganzhi: '庚子', palace: '子宫', xianShenshaNotes: notes }]);
    expect(s.steps[0].notes).toHaveLength(6);
    expect(s.steps[0].total).toBe(9);
    expect(s.totalNotes).toBe(9);
  });

  it('② 无注记的大限仍列出（stepsWithNotes 单独计数）', () => {
    const s = summarizeFromSteps([
      { startYear: 2000, endYear: 2009, xianShenshaNotes: [] },
      { startYear: 2010, endYear: 2019, xianShenshaNotes: [{ rule: '空中空', verdict: 'v', quote: 'q' }] },
    ]);
    expect(s.steps).toHaveLength(2);
    expect(s.stepsWithNotes).toBe(1);
    expect(s.totalSteps).toBe(2);
  });

  it('③ 空/undefined 不抛错，返回空摘要', () => {
    expect(summarizeFromSteps(undefined)).toEqual({ steps: [], stepsWithNotes: 0, totalSteps: 0, totalNotes: 0 });
    expect(summarizeFromSteps(null).totalSteps).toBe(0);
  });

  it('④ 反证：不解包 notes 上限时（改 MAX 为 9）应看到 9 条 —— 说明①的上限真的在起作用', () => {
    const notes = Array.from({ length: 9 }, (_, i) => ({ rule: `R${i}`, verdict: 'v', quote: 'q' }));
    const raw = notes.length;
    const s = summarizeFromSteps([{ xianShenshaNotes: notes }]);
    expect(raw).toBeGreaterThan(s.steps[0].notes.length);
  });
});
