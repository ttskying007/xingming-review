/**
 * B5667（用户裁定）—— 事件结构化字段：`category / direction / status`。
 *
 * 口径（复审 CAL-01）：只有「已发生」的事件能验证应期；"未婚/计划结婚"不能被当作"结婚发生"；
 * 方向（正/负）与解释度分开保存，不靠叙述里的单字去猜。
 */
import { describe, it, expect } from 'vitest';
import { runEventBacktestCalibration } from '../../src/engine/event_backtest_engine.ts';

const chart = { day: { gan: '甲', zhi: '子' } } as any;
const scoring = {
  dayunDetails: [{ startAge: 0, endAge: 120, score: 60, dayunShishen: '正官', dayunGanZhi: '庚午', yongshenMatch: '用', yearlyOverview: [] }],
} as any;

describe('B5667 · 结构化事件', () => {
  it('显式 category 覆盖关键词（描述写着"去公园"也能按 health 解释）', () => {
    const r = runEventBacktestCalibration(chart, scoring, [
      { year: 2020, description: '去公园', category: 'health' },
    ], 1984);
    const n = r.matchNodes[0] as any;
    expect(n.category).toBe('health');
    expect(n.encodable).toBe(true);
  });

  it('否定/计划事件不参与解释分（"未婚"不得当"结婚"）', () => {
    const r = runEventBacktestCalibration(chart, scoring, [
      { year: 2020, description: '结婚', status: 'negated' },
      { year: 2021, description: '结婚', status: 'planned' },
    ], 1984);
    expect(r.matchNodes.every((n) => (n as any).encodable === false)).toBe(true);
    expect(r.explanationScore).toBeNull();
    expect(r.calibrationFactor).toBe(1.0);
  });

  it('方向字段随节点保存（不改变评分公式）', () => {
    const r = runEventBacktestCalibration(chart, scoring, [
      { year: 2020, description: '失业', category: 'career', direction: 'negative' },
    ], 1984);
    const n = r.matchNodes[0] as any;
    expect(n.direction).toBe('negative');
    expect(n.status).toBe('occurred');
  });

  it('已发生 + 显式类别 ⇒ 正常编码（默认 status=occurred）', () => {
    const r = runEventBacktestCalibration(chart, scoring, [
      { year: 2020, description: '住院', category: 'health', direction: 'negative' },
    ], 1984);
    expect(r.matchNodes[0].encodable ?? true).not.toBe(false);
    expect(r.explanationScore).not.toBeNull();
  });
});
