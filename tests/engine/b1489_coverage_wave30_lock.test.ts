/**
 * B1489 永久锁：覆盖深化第三十波——玉函经/地理辨正/催官篇续三则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1489 覆盖深化第三十波', () => {
  it('锁1：YHJ_009 水以曲折为龙——water/water_curved_incoming 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YHJ_009');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(rule.effect.scoreDelta).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_curved_incoming'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：DLBZ_008 金龙动——dragon/dragon_undulating 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DLBZ_008');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('dragon');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['dragon_undulating'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(rule.effect.scoreDelta).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'dragon_undulating'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：CGXC_017 龙真穴的——dragon/dragon_lively（derived：起伏或生龙）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'CGXC_017');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('dragon');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['dragon_lively'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(rule.effect.scoreDelta).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'dragon_lively'[\s\S]*?h\('dragon_undulating'\)/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：覆盖矩阵推进——三书目 withRule 推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '玉函经')!.withRule).toBeGreaterThanOrEqual(5);
    expect(rep.bySources.find((x) => x.source === '地理辨正')!.withRule).toBeGreaterThanOrEqual(5);
    expect(rep.bySources.find((x) => x.source === '催官篇续')!.withRule).toBeGreaterThanOrEqual(5);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
