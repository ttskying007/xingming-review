/**
 * B1474 永久锁：覆盖深化第十八波——催官篇续玄武垂头 + 砂水环抱。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1474 覆盖深化第十八波（催官篇续）', () => {
  it('锁1：CGXC_009 玄武垂头——water/water_wrapping 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'CGXC_009');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_wrapping'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_wrapping'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：CGXC_014 砂水环抱——sand/enclosed_feeling（四兽围合）', () => {
    const p = getAllPassages().find((x) => x.id === 'CGXC_014');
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

  it('锁3：覆盖矩阵推进——催官篇续 withRule≥4 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '催官篇续');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(4);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });

  it('锁4：阳宅指南差距诚实维持——2 条既有 rule 不强挂幽灵', () => {
    const yz = getAllPassages().filter((p) => p.source === '阳宅指南' && p.rule);
    expect(yz.length).toBe(2); // 均 overall 维度；余 57 条为理气排宅/元运语，无 produced token 可贴（B1469 裁定不挂幽灵）
    expect(yz.every((p) => p.rule!.dimension === 'overall')).toBe(true);
  });
});
