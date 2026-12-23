/**
 * B1491 永久锁：覆盖深化第三十二波——疑龙经三则 + 葬法倒杖蜂腰一则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1491 覆盖深化第三十二波（疑龙经/葬法倒杖）', () => {
  it('锁1：YLJ_014 水口犬牙交锁——water/guarded_water_mouth（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_014');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guarded_water_mouth'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：YLJ_015 水聚天心——xue/mingtang_water（produced）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_015');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_water'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(REGISTRY).toMatch(/token: 'mingtang_water'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：YLJ_012 朝迎有情——sand/enclosed_feeling 正向 +2', () => {
    const p = getAllPassages().find((x) => x.id === 'YLJ_012');
    expect(p!.rule!.dimension).toBe('sand');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['enclosed_feeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：ZFDZS_031 蜂腰之势——dragon/wasp_waist_pass（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'ZFDZS_031');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['wasp_waist_pass'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——疑龙经 withRule≥3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '疑龙经')!.withRule).toBeGreaterThanOrEqual(3);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
