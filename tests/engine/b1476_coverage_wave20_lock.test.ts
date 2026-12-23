/**
 * B1476 永久锁：覆盖深化第二十波——玉函经水法两则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1476 覆盖深化第二十波（玉函经）', () => {
  it('锁1：YHJ_004 水融明堂——water/mingtang_water 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YHJ_004');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['mingtang_water'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'mingtang_water'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：YHJ_008 水口寻气——water/water_gate_locked 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'YHJ_008');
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

  it('锁3：覆盖矩阵推进——玉函经 withRule≥4 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '玉函经');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(4);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
