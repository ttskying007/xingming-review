/**
 * B1499 永久锁：覆盖深化第四十波——堪舆经两则 + 堪舆倒杖诀一则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1499 覆盖深化第四十波', () => {
  it('锁1：KYJ_003 外接堂气水聚砂抱——water/water_gathering 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYJ_003');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：KYJ_009 退卸剥换方成美质——dragon/dragon_peeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYJ_009');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_peeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：KYDZ_030 青龙抱弓白虎朝内——sand/enclosed_feeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYDZ_030');
    expect(p!.rule!.dimension).toBe('sand');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['enclosed_feeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：覆盖矩阵推进——堪舆经/堪舆倒杖诀 withRule 增量且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '堪舆经')!.withRule).toBeGreaterThanOrEqual(12);
    expect(rep.bySources.find((x) => x.source === '堪舆倒杖诀')!.withRule).toBeGreaterThanOrEqual(13);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
