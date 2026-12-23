/**
 * B1512 永久锁：覆盖深化第五十一波——地理正宗一则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1512 覆盖深化第五十一波', () => {
  it('锁1：DLZZ_004 气乘风散界水止——water/crossing_water_stops_dragon 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DLZZ_004');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['crossing_water_stops_dragon'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '地理正宗')!.withRule).toBeGreaterThanOrEqual(10);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
