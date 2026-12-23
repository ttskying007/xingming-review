/**
 * B5645（审计 SIG-05）—— 七政年度分：非有限数不得进入合成。
 *
 * 原判据 `typeof r.score !== 'number'`：
 *   - `NaN` 通过 ⇒ `Math.max(0, Math.min(100, NaN))` = NaN ⇒ K 线整段塌成空
 *   - `Infinity` 通过 ⇒ 被钳成 100 ⇒ "数据坏了"被渲染成"满分"
 * 修正量 `netAdjustment` 同理：NaN 会把**有效基础分**一起毁掉。
 * 口径：无效基础分 ⇒ 审计回退中性分 50；无效修正 ⇒ 保留基础分。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const analyzeMock = vi.fn();
const classicMock = vi.fn();
const auditMock = vi.fn();

vi.mock('../../src/engine/qizheng/qizheng_liunian_engine.ts', () => ({
  analyzeQizhengLiunianYear: (...args: unknown[]) => analyzeMock(...args),
}));
vi.mock('../../src/engine/qizheng/guolao_classic_link.ts', () => ({
  evaluateGuolaoClassics: (...args: unknown[]) => classicMock(...args),
}));
vi.mock('../../src/engine/audit/fallback_log.ts', () => ({
  recordAndFlush: (...args: unknown[]) => auditMock(...args),
}));

import { computeQizhengYearScore } from '../../src/engine/qizheng/qizheng_year_score.ts';

const chart = { planets: [] } as never;

describe('B5645 SIG-05 · computeQizhengYearScore 有限性防护', () => {
  beforeEach(() => {
    analyzeMock.mockReset();
    classicMock.mockReset();
    auditMock.mockReset();
    classicMock.mockReturnValue({ evidences: [], netAdjustment: 0 });
  });

  it('正常分照旧（含四舍五入与 0–100 钳制）', () => {
    analyzeMock.mockReturnValue({ score: 77.6 });
    expect(computeQizhengYearScore(chart, 2026)).toBe(78);
    analyzeMock.mockReturnValue({ score: 140 });
    expect(computeQizhengYearScore(chart, 2026)).toBe(100);
  });

  it('NaN 基础分 ⇒ 审计 + 中性分 50（不是 NaN）', () => {
    analyzeMock.mockReturnValue({ score: Number.NaN });
    const v = computeQizhengYearScore(chart, 2026);
    expect(Number.isFinite(v)).toBe(true);
    expect(v).toBe(50);
    expect(auditMock).toHaveBeenCalled();
  });

  it('Infinity 基础分 ⇒ 中性分 50（不得被钳成 100 冒充满分）', () => {
    analyzeMock.mockReturnValue({ score: Number.POSITIVE_INFINITY });
    expect(computeQizhengYearScore(chart, 2026)).toBe(50);
    analyzeMock.mockReturnValue({ score: Number.NEGATIVE_INFINITY });
    expect(computeQizhengYearScore(chart, 2026)).toBe(50);
  });

  it('字符串分（类型坏了）同样回退 50', () => {
    analyzeMock.mockReturnValue({ score: '99' as never });
    expect(computeQizhengYearScore(chart, 2026)).toBe(50);
  });

  it('有效修正照旧限幅 ±5（合法 +9 → +5）', () => {
    analyzeMock.mockReturnValue({ score: 60 });
    classicMock.mockReturnValue({ evidences: [{ id: 'x' }], netAdjustment: 9 });
    expect(computeQizhengYearScore(chart, 2026)).toBe(65);
  });

  it('NaN 修正量 ⇒ 保留基础分 + 审计（不能把分毁成 NaN）', () => {
    analyzeMock.mockReturnValue({ score: 82 });
    classicMock.mockReturnValue({ evidences: [{ id: 'x' }], netAdjustment: Number.NaN });
    const v = computeQizhengYearScore(chart, 2026);
    expect(v).toBe(82);
    expect(auditMock).toHaveBeenCalledWith(
      'qizheng-year',
      expect.stringContaining('修正量非有限值'),
      expect.any(String),
      expect.any(String),
    );
  });

  it('缺盘 / 单年分析抛错 仍回退 50（原行为不回归）', () => {
    expect(computeQizhengYearScore(undefined, 2026)).toBe(50);
    analyzeMock.mockImplementation(() => { throw new Error('boom'); });
    expect(computeQizhengYearScore(chart, 2026)).toBe(50);
  });
});
