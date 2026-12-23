/**
 * B1492 永久锁：覆盖深化第三十三波——疑龙经三则 + 葬法倒杖过脉一则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1492 覆盖深化第三十三波', () => {
  it('锁1：YLJ_003 平地须看水绕侧——water/water_wrapping 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_003');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_wrapping'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(REGISTRY).toMatch(/token: 'water_wrapping'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：YLJ_009 跌下起窝钳——dragon/dragon_undulating 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_009');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_undulating'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：YLJ_025 近案远朝——sand/four_symbols_complete 正向 +2', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_025');
    expect(p!.rule!.dimension).toBe('sand');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['four_symbols_complete'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：ZFDZS_027 草蛇灰线过脉分明——dragon/guoxia_tight（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'ZFDZS_027');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guoxia_tight'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(REGISTRY).toMatch(/token: 'guoxia_tight'/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——疑龙经 withRule≥6 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '疑龙经')!.withRule).toBeGreaterThanOrEqual(6);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
