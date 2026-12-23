/**
 * B1495 永久锁：覆盖深化第三十六波——催官篇三则 + 雪心赋罗星水口一则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1495 覆盖深化第三十六波', () => {
  it('锁1：CGP_001 龙行起伏如蛇游——dragon/dragon_undulating 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'CGP_001');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_undulating'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：CGP_003 博换如更衣——dragon/dragon_peeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'CGP_003');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_peeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：CGP_005 入首如咽喉细紧——dragon/wasp_waist_pass（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'CGP_005');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['wasp_waist_pass'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：XXF_047 罗星禽星关镇水口——water/guarded_water_mouth（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_047');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guarded_water_mouth'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——催官篇 withRule≥8 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '催官篇')!.withRule).toBeGreaterThanOrEqual(8);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
