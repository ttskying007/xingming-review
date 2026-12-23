/**
 * B1497 永久锁：覆盖深化第三十八波——峦头指迷两则 + 堪舆说原两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1497 覆盖深化第三十八波', () => {
  it('锁1：LTZM_010 罗星镇守水口——water/guarded_water_mouth（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_010');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guarded_water_mouth'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：LTZM_044 明堂方广可容万马——xue/mingtang_present 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_044');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：KYSY_015 过峡六式峡正穴正——dragon/guoxia_tight（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYSY_015');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guoxia_tight'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：KYSY_030 兜襟堂气止龙界水——water/water_gathering 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYSY_030');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——峦头指迷/堪舆说原 withRule 增量且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '峦头指迷')!.withRule).toBeGreaterThanOrEqual(4);
    expect(rep.bySources.find((x) => x.source === '堪舆说原')!.withRule).toBeGreaterThanOrEqual(3);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
