/**
 * B5679（复审 §04）—— 回测指标必须只算"已发生/未发生"的标签，未知/计划不进分母；
 * 无概率不得伪造 Brier；无标签不得报 precision/recall。
 */
import { describe, it, expect } from 'vitest';
import { validateEvents } from '../../src/engine/event_validation.ts';

describe('B5679 · 事件回测指标', () => {
  it('TP/FP/FN/TN：按 person+category+窗口相交匹配，一条标签至多一预测', () => {
    const labels = [
      { personId: 'p1', year: 2020, category: 'career', occurred: true },
      { personId: 'p1', year: 2022, category: 'career', occurred: true },            // 无预测 ⇒ FN
      { personId: 'p2', year: 2020, category: 'health', occurred: false },           // 负样本
      { personId: 'p2', year: 2021, category: 'health', occurred: false },           // 负样本 + FP
    ];
    const preds = [
      { personId: 'p1', year: 2020, category: 'career' },
      { personId: 'p2', year: 2021, category: 'health' },
      { personId: 'p9', year: 2020, category: 'career' },                             // 无标签 ⇒ unscored
    ];
    const m = validateEvents(labels as never, preds as never);
    expect([m.tp, m.fp, m.fn, m.tn]).toEqual([1, 1, 1, 1]);
    expect(m.precision).toBeCloseTo(0.5, 4);
    expect(m.recall).toBeCloseTo(0.5, 4);
    expect(m.unscoredPredictions).toBe(1);
  });

  it('planned/unknown 不进分母；negated 作负样本（occurred 被纠正并留 note）', () => {
    const labels = [
      { personId: 'p', year: 2020, category: 'marriage', occurred: true, status: 'planned' },
      { personId: 'p', year: 2021, category: 'marriage', occurred: true, status: 'unknown' },
      { personId: 'p', year: 2022, category: 'marriage', occurred: true, status: 'negated' },
    ];
    const m = validateEvents(labels as never, []);
    expect(m.evaluable).toBe(1);
    expect(m.excluded).toMatchObject({ planned: 1, unknown: 1, negatedAsNegative: 1 });
    expect(m.tn).toBe(1);
    expect(m.notes.join(' ')).toContain('已按 negated 纠正');
  });

  it('窗口相交才算匹配（跨年窗口）', () => {
    const labels = [{ personId: 'p', year: 2020, window: [2020, 2022] as [number, number], category: 'career', occurred: true }];
    const preds = [{ personId: 'p', year: 2021, window: [2021, 2021] as [number, number], category: 'career' }];
    expect(validateEvents(labels as never, preds as never).tp).toBe(1);
  });

  it('无概率 ⇒ Brier/可靠性 null（不伪造）', () => {
    const m = validateEvents(
      [{ personId: 'p', year: 2020, category: 'career', occurred: true }] as never,
      [{ personId: 'p', year: 2020, category: 'career' }] as never,
    );
    expect(m.brier).toBeNull();
    expect(m.reliability).toEqual([]);
    expect(m.notes.join(' ')).toContain('不得用解释分代替');
  });

  it('有概率 ⇒ Brier 与可靠性分箱（先输出概率才可算）', () => {
    const labels = [
      { personId: 'p', year: 2020, category: 'career', occurred: true },
      { personId: 'p', year: 2021, category: 'career', occurred: false },
    ];
    const preds = [
      { personId: 'p', year: 2020, category: 'career', probability: 0.9 },
      { personId: 'p', year: 2021, category: 'career', probability: 0.2 },
    ];
    const m = validateEvents(labels as never, preds as never);
    // Brier = ((0.9-1)^2 + (0.2-0)^2)/2 = (0.01+0.04)/2 = 0.025
    expect(m.brier).toBeCloseTo(0.025, 4);
    expect(m.probabilityKnown).toBe(2);
    expect(m.reliability.length).toBe(2);
  });

  it('空标签 ⇒ 不报 precision/recall', () => {
    const m = validateEvents([], [{ personId: 'p', year: 2020, category: 'x' }] as never);
    expect(m.precision).toBeNull();
    expect(m.recall).toBeNull();
    expect(m.notes.join(' ')).toContain('没有可评估标签');
  });
});
