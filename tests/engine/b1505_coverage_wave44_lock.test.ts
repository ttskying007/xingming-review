/**
 * B1505 永久锁：覆盖深化第四十四波——峦头指迷两则 + 疑龙经两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1505 覆盖深化第四十四波', () => {
  it('锁1：LTZM_007 右弼隐脉入平田结穴——xue/flat_terrain 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_007');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['flat_terrain'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：LTZM_036 四证穴法界水上分下合——water/water_gathering 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_036');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：YLJ_013 龙虎护身环抱相顾——sand/enclosed_feeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_013');
    expect(p!.rule!.dimension).toBe('sand');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['enclosed_feeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：YLJ_016 龙止水交穴自生——water/two_waters_embrace 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_016');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['two_waters_embrace'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——峦头指迷/疑龙经 withRule 推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '峦头指迷')!.withRule).toBeGreaterThanOrEqual(8);
    expect(rep.bySources.find((x) => x.source === '疑龙经')!.withRule).toBeGreaterThanOrEqual(8);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
