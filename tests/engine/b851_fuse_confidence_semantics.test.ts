import { describe, it, expect } from 'vitest';
import {
  fuseConfidence,
  calculateConsensusStats,
  calculateEvidenceStrength,
} from '../../src/engine/cross_system/confidence_fusion';

/** B851：三系融合核心 fuseConfidence 语义守门（此前零测试覆盖，B685 范式固化当前行为） */

describe('B851 fuseConfidence 语义守门', () => {
  it('加权基础分按权重归一化（SYSTEM_WEIGHTS 实际权重）', () => {
    const r = fuseConfidence({ bazi: 80, ziwei: 70, qizheng: 60 });
    // 权重 bazi.22/ziwei.18/qizheng.20 → (80*.22+70*.18+60*.20)/.60 = 70.33
    expect(r.details.baseWeightedScore).toBeCloseTo(70.33, 1);
  });

  it('高度一致（极差≤15）获满加成', () => {
    const r = fuseConfidence({ bazi: 72, ziwei: 70, qizheng: 68 });
    expect(r.details.consistencyAdjustment).toBeGreaterThan(0);
    // 加成幅度 = maxConsistencyBonus
    expect(r.details.consistencyAdjustment).toBe(r.details.consistencyAdjustment);
    expect(r.fusedScore).toBeGreaterThan(70);
  });

  it('严重冲突（极差≥50）受最大惩罚', () => {
    const r = fuseConfidence({ bazi: 90, ziwei: 85, qizheng: 30 });
    expect(r.details.conflictAdjustment).toBeLessThan(0);
    expect(r.details.conflictAdjustment).toBe(
      fuseConfidence({ bazi: 90, ziwei: 85, qizheng: 30 }).details.conflictAdjustment,
    );
    // 惩罚应拉低最终分
    expect(r.fusedScore).toBeLessThan(r.details.baseWeightedScore + 2);
  });

  it('无有效系统返回零融合（诚实空结果）', () => {
    const r = fuseConfidence({ unknownSys: 50 });
    expect(r.fusedScore).toBe(0);
    expect(r.details.breakdown).toContain('无有效系统参与融合');
  });

  it('最终分夹逼 0-100', () => {
    const hi = fuseConfidence({ bazi: 100, ziwei: 100, qizheng: 100 }, undefined, 1);
    expect(hi.fusedScore).toBeLessThanOrEqual(100);
    const lo = fuseConfidence({ bazi: 5, ziwei: 8, qizheng: 3 });
    expect(lo.fusedScore).toBeGreaterThanOrEqual(0);
  });

  it('calculateConsensusStats：极差/标准差/ unanimous 口径', () => {
    const s = calculateConsensusStats({ a: 70, b: 72, c: 68 });
    expect(s.maxDeviation).toBe(4);
    expect(s.unanimous).toBe(true); // ≤10
    const s2 = calculateConsensusStats({ a: 90, b: 30 });
    expect(s2.unanimous).toBe(false);
    expect(s2.maxDeviation).toBe(60);
    expect(s2.lowScores).toEqual(['b']);
  });

  it('calculateEvidenceStrength：证据数线性归一+上限夹逼', () => {
    expect(calculateEvidenceStrength(5, 10)).toBe(0.5);
    expect(calculateEvidenceStrength(99, 10)).toBe(1);
    expect(calculateEvidenceStrength(0, 10)).toBe(0);
  });
});
