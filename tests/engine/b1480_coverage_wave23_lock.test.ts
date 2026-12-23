/**
 * B1480 永久锁：覆盖深化第二十三波——平砂玉尺经水聚两则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1480 覆盖深化第二十三波（平砂玉尺经）', () => {
  it('锁1：PSCJ_025 旺水聚堂——water/water_gathering 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_025');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_gathering'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：PSCJ_026 双兴并至——water/water_gathering_hall（derived：水聚+明堂）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_026');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_gathering_hall'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_gathering_hall'[\s\S]*?h\('water_gathering'\)[\s\S]*?mingtang_present/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——平砂玉尺经 withRule≥6 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '平砂玉尺经');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(6);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
