/**
 * B1509 永久锁：覆盖深化第四十八波——地理人子须知两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1509 覆盖深化第四十八波', () => {
  it('锁1：RZXZ_018 水贵弯曲环抱——water/water_curved_incoming 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_018');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：RZXZ_019 天门开地户闭——water/guarded_water_mouth 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_019');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guarded_water_mouth'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '地理人子须知')!.withRule).toBeGreaterThanOrEqual(11);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
