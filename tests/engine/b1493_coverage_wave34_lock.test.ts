/**
 * B1493 永久锁：覆盖深化第三十四波——地理人子须知三则 + 葬法倒杖两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1493 覆盖深化第三十四波', () => {
  it('锁1：RZXZ_015 朝案有情——sand/enclosed_feeling 正向 +2', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_015');
    expect(p!.rule!.dimension).toBe('sand');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['enclosed_feeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：RZXZ_023 内堂聚外堂宽——xue/mingtang_present 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_023');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：RZXZ_024 明堂聚水最吉——xue/mingtang_water 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_024');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_water'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：ZFDZS_019 明堂宽展——xue/mingtang_present 正向 +2（supplement 单行对象）', () => {
    const p = getAllPassages().find((x) => x.id === 'ZFDZS_019');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：ZFDZS_032 横抱如抱儿——water/water_embrace 正向 +2（supplement 单行对象）', () => {
    const p = getAllPassages().find((x) => x.id === 'ZFDZS_032');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_embrace'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁6：覆盖矩阵推进——地理人子须知 withRule≥9 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '地理人子须知')!.withRule).toBeGreaterThanOrEqual(9);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
