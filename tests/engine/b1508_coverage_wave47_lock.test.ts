/**
 * B1508 永久锁：覆盖深化第四十七波——红囊经/玉函经各一则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1508 覆盖深化第四十七波', () => {
  it('锁1：HNJ_011 放水十四局穴前水直流——water/water_straight_outflow 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'HNJ_011');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_straight_outflow'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：YHJ_005 过峡束气至入首定穴——dragon/guoxia_tight 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YHJ_005');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guoxia_tight'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '红囊经')!.withRule).toBeGreaterThanOrEqual(4);
    expect(rep.bySources.find((x) => x.source === '玉函经')!.withRule).toBeGreaterThanOrEqual(6);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
