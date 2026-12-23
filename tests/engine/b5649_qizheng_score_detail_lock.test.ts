/**
 * B5649（审计 SCORE-07 的可核对部分）—— 七政年度分要能区分「真的 50 分」与「缺数据回填 50」。
 *
 * 审计原文：「缺失不是中性。多系无数据填 50，压缩变动；区分真实 50 与回填 50，展示有效权重占比。」
 * 本批**不改权重、不改方向语义**（那要产品定义版本化后双跑），只把 `fallback` 暴露出来，
 * 供 K 线面板显示「有效系统 N/7（回填 M）」。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const analyzeMock = vi.fn();
const classicMock = vi.fn();
const auditMock = vi.fn();

vi.mock('../../src/engine/qizheng/qizheng_liunian_engine.ts', () => ({
  analyzeQizhengLiunianYear: (...a: unknown[]) => analyzeMock(...a),
}));
vi.mock('../../src/engine/qizheng/guolao_classic_link.ts', () => ({
  evaluateGuolaoClassics: (...a: unknown[]) => classicMock(...a),
}));
vi.mock('../../src/engine/audit/fallback_log.ts', () => ({
  recordAndFlush: (...a: unknown[]) => auditMock(...a),
}));

import {
  computeQizhengYearScore,
  computeQizhengYearScoreDetailed,
} from '../../src/engine/qizheng/qizheng_year_score.ts';

const chart = { planets: [] } as never;

describe('B5649 · 七政年度分：fallback 元信息', () => {
  beforeEach(() => {
    analyzeMock.mockReset();
    classicMock.mockReset();
    auditMock.mockReset();
    classicMock.mockReturnValue({ evidences: [], netAdjustment: 0 });
  });

  it('缺盘 ⇒ fallback=true，score=50，带原因', () => {
    const d = computeQizhengYearScoreDetailed(undefined, 2026);
    expect(d).toEqual({ score: 50, fallback: true, reason: '缺七政星盘' });
  });

  it('正常分 ⇒ fallback=false（真 50 分也不许被标成回填）', () => {
    analyzeMock.mockReturnValue({ score: 50 });
    const d = computeQizhengYearScoreDetailed(chart, 2026);
    expect(d.fallback).toBe(false);
    expect(d.score).toBe(50);
  });

  it('NaN/∞ 分 ⇒ fallback=true + 审计', () => {
    analyzeMock.mockReturnValue({ score: Number.NaN });
    expect(computeQizhengYearScoreDetailed(chart, 2026)).toMatchObject({ score: 50, fallback: true });
    analyzeMock.mockReturnValue({ score: Number.POSITIVE_INFINITY });
    expect(computeQizhengYearScoreDetailed(chart, 2026).fallback).toBe(true);
    expect(auditMock).toHaveBeenCalled();
  });

  it('异常 ⇒ fallback=true + 原因', () => {
    analyzeMock.mockImplementation(() => { throw new Error('boom'); });
    const d = computeQizhengYearScoreDetailed(chart, 2026);
    expect(d.fallback).toBe(true);
    expect(d.reason).toBe('单年分析异常');
  });

  it('数字版与详细版分值一致（旧签名零回归）', () => {
    analyzeMock.mockReturnValue({ score: 73.4 });
    expect(computeQizhengYearScore(chart, 2026)).toBe(computeQizhengYearScoreDetailed(chart, 2026).score);
    expect(computeQizhengYearScore(chart, 2026)).toBe(73);
  });
});
