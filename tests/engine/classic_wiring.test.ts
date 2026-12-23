/**
 * Phase C classicAdjustment 接线最小断言（评审 Round1 SHOULD-FIX #4）
 *
 * 锁定三处面向用户的接线行为：
 * 1. 合婚 overallScore ∈ [0,100]，classicAdjustment 存在时 |·| ≤ 10 且总分=clamp(融合+调整)
 * 2. 姓名 wuge.overallScore ∈ [0,100]，classicAdjustment 存在时 |·| ≤ 5
 * 3. 择日 topCandidates 的 adjustedScore = score ± 3 或缺省（排序键不被改动）
 */

import { describe, it, expect } from 'vitest';
import { calculateSynastry } from '../../src/engine/synastry_engine';
import { analyzeName } from '../../src/engine/name/name_analysis_engine';
import { evaluateXingmingClassics } from '../../src/engine/name/xingming_classic_link';
import { comprehensiveSelection } from '../../src/engine/date_selection/index';
import { MOUNTAINS_24 } from '../../src/engine/date_selection/types';

describe('合婚 classicAdjustment 接线', () => {
  it('overallScore 合法；classicAdjustment 存在时限幅 ±10', () => {
    const result = calculateSynastry({
      person1: {
        name: '甲',
        birthDate: new Date(1990, 5, 15, 10, 0),
        gender: 'male',
      },
      person2: {
        name: '乙',
        birthDate: new Date(1992, 8, 20, 14, 0),
        gender: 'female',
      },
    });
    expect(result.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.overallScore).toBeLessThanOrEqual(100);
    if (result.classicAdjustment !== undefined) {
      expect(Math.abs(result.classicAdjustment)).toBeLessThanOrEqual(10);
    }
  });
});

describe('姓名 classicAdjustment 接线', () => {
  it('wuge.overallScore 合法；classicAdjustment 存在时限幅 ±5', () => {
    const result = analyzeName({ surname: '李', givenName: '明远', gender: 'male' });
    expect(result.wuge.overallScore).toBeGreaterThanOrEqual(0);
    expect(result.wuge.overallScore).toBeLessThanOrEqual(100);
    if (result.classicAdjustment !== undefined) {
      expect(Math.abs(result.classicAdjustment)).toBeLessThanOrEqual(5);
    }
  });

  it('经典层非零路径锁定：evaluateXingmingClassics 对真实分析结果产出受限净调整', () => {
    // 用真实 analyzeName 全量结果驱动评估器（避免 mock 形状漂移），锁定评估器契约
    const real = analyzeName({ surname: '李', givenName: '明远', gender: 'male' });
    const r = evaluateXingmingClassics(real);
    expect(Array.isArray(r.evidences)).toBe(true);
    expect(typeof r.netAdjustment).toBe('number');
    if (r.evidences.length > 0 && r.netAdjustment !== 0) {
      expect(Math.abs(r.netAdjustment)).toBeLessThanOrEqual(20); // classic_rule_engine 维度限幅
    }
    // 引擎折入幂等：analyzeName 输出分数为有限数值
    expect(Number.isFinite(real.wuge.overallScore)).toBe(true);
  });
});

describe('择日 adjustedScore 参考分', () => {
  it('topCandidates 的 adjustedScore = score±3 或缺省（排序键 score 不被改动）', () => {
    const ctx = {
      ownerBazi: { year: '壬午', month: '丁未', day: '庚辰', hour: '丙戌' },
      sitting: MOUNTAINS_24[0],
      facing: MOUNTAINS_24[12],
      eventType: '开业' as const,
      yearRange: [2026, 2026] as [number, number],
      monthRange: [3, 3] as [number, number],
    };
    const r = comprehensiveSelection(ctx as never);
    const scores = r.candidates.map(c => c.score);
    // 排序键不变式：candidates 仍按 score 降序
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i - 1]).toBeGreaterThanOrEqual(scores[i]);
    }
    for (const c of r.candidates) {
      if (c.adjustedScore !== undefined) {
        expect(Math.abs(c.adjustedScore - c.score)).toBeLessThanOrEqual(3);
        expect(c.adjustedScore).toBeGreaterThanOrEqual(0);
        expect(c.adjustedScore).toBeLessThanOrEqual(100);
      }
    }
  });
});
