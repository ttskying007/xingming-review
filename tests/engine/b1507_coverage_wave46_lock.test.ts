/**
 * B1507 永久锁：覆盖深化第四十六波——平砂玉尺经两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1507 覆盖深化第四十六波', () => {
  it('锁1：PSCJ_016 平原铺毡细认交衿——xue/flat_terrain 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_016');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['flat_terrain'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：PSCJ_010 甲卯成胎气止水交——water/crossing_water_stops_dragon 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_010');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['crossing_water_stops_dragon'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——平砂玉尺经 withRule 推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '平砂玉尺经')!.withRule).toBeGreaterThanOrEqual(11);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
