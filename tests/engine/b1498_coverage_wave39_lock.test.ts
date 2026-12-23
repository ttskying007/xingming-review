/**
 * B1498 永久锁：覆盖深化第三十九波——地理啖蔗录三则 + 十二杖法一则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1498 覆盖深化第三十九波', () => {
  it('锁1：DDZ_004 过峡迎送之砂——dragon/guoxia_tight（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DDZ_004');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guoxia_tight'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：DDZ_011 水口砂关锁严密——water/water_gate_locked 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DDZ_011');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gate_locked'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：DDZ_016 明堂平正圆净——xue/mingtang_present 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DDZ_016');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：SEZF_016 砂水关锁缠护——sand/tight_enclosure（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'SEZF_016');
    expect(p!.rule!.dimension).toBe('sand');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['tight_enclosure'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——地理啖蔗录/十二杖法 withRule 增量且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '地理啖蔗录')!.withRule).toBeGreaterThanOrEqual(4);
    expect(rep.bySources.find((x) => x.source === '十二杖法')!.withRule).toBeGreaterThanOrEqual(3);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
