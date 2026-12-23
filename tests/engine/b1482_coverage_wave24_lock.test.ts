/**
 * B1482 永久锁：覆盖深化第二十四波——地理人子须知三则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1482 覆盖深化第二十四波（地理人子须知）', () => {
  it('锁1：RZXZ_007 明堂宽平——xue/mingtang_present 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_007');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('xue');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'mingtang_present'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：RZXZ_016 水口关锁——water/water_gate_locked 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_016');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_gate_locked'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_gate_locked'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：RZXZ_017 水到龙止——water/crossing_water_stops_dragon（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_017');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['crossing_water_stops_dragon'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'crossing_water_stops_dragon'[\s\S]*?h\('water_exit_present'\)[\s\S]*?water_gate_locked/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：覆盖矩阵推进——地理人子须知 withRule≥6 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '地理人子须知');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(6);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
