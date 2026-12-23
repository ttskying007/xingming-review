/**
 * B1511 永久锁：覆盖深化第五十波——山洋指迷两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1511 覆盖深化第五十波', () => {
  it('锁1：SYZM_001 龙行起伏顿跌——dragon/dragon_undulating 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'SYZM_001');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_undulating'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：SYZM_016 穴场平坦圆净——xue/flat_terrain 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'SYZM_016');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['flat_terrain'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '山洋指迷')!.withRule).toBeGreaterThanOrEqual(5);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
