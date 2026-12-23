/**
 * B1514 永久锁：覆盖深化第五十三波——堪舆经两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1514 覆盖深化第五十三波', () => {
  it('锁1：KYJ_013 生龙出脉一起一伏——dragon/dragon_undulating 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYJ_013');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_undulating'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：KYJ_007 剥落平洋高田平地——xue/flat_terrain 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYJ_007');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['flat_terrain'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '堪舆经')!.withRule).toBeGreaterThanOrEqual(14);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
