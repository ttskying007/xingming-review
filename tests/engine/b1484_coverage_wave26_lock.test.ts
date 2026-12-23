/**
 * B1484 永久锁：覆盖深化第二十六波——雪心赋补遗明堂四兽。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1484 覆盖深化第二十六波（雪心赋补遗）', () => {
  it('锁1：XQBY_006 明堂聚水——xue/[mingtang_present, water_gathering] 双 token 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XQBY_006');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('xue');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['mingtang_present', 'water_gathering'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'mingtang_present'.*produced/);
    expect(REGISTRY).toMatch(/token: 'water_gathering'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：XQBY_007 四兽安位——sand/enclosed_feeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XQBY_007');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('sand');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['enclosed_feeling'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'enclosed_feeling'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——雪心赋补遗 withRule≥6 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '雪心赋补遗');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(6);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
