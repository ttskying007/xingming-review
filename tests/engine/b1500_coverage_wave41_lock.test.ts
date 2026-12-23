/**
 * B1500 永久锁：覆盖深化第四十一波——堪舆漫兴两则 + 峦头指迷两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1500 覆盖深化第四十一波', () => {
  it('锁1：KYMX_012 来水宜长宜曲——water/water_curved_incoming 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYMX_012');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：KYMX_017 明堂宽阔平坦——xue/mingtang_present 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYMX_017');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：LTZM_032 平洋得突兼水绕——water/water_wrapping 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_032');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_wrapping'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：LTZM_038 蝉翼牛角弯环抱转——sand/enclosed_feeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_038');
    expect(p!.rule!.dimension).toBe('sand');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['enclosed_feeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——堪舆漫兴/峦头指迷 withRule 增量且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '堪舆漫兴')!.withRule).toBeGreaterThanOrEqual(3);
    expect(rep.bySources.find((x) => x.source === '峦头指迷')!.withRule).toBeGreaterThanOrEqual(6);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
