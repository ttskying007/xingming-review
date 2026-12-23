/**
 * B1510 永久锁：覆盖深化第四十九波——堪舆漫兴三则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1510 覆盖深化第四十九波', () => {
  it('锁1：KYMX_003 真龙起伏顿跌——dragon/dragon_undulating 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYMX_003');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_undulating'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：KYMX_004 平洋龙以水为龙——xue/flat_terrain 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYMX_004');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['flat_terrain'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：KYMX_007 砂水交会——water/water_gathering 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYMX_007');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '堪舆漫兴')!.withRule).toBeGreaterThanOrEqual(6);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
