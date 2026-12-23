/**
 * B1478 永久锁：覆盖深化第二十一波——新三合派要诀两则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1478 覆盖深化第二十一波（新三合派要诀）', () => {
  it('锁1：XSHP_003 长生去墓绝——water/water_exit_present 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XSHP_003');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_exit_present'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_exit_present'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：XSHP_011 砂位生旺——sand/four_symbols_complete 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XSHP_011');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('sand');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['four_symbols_complete'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'four_symbols_complete'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——新三合派要诀 withRule≥4 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '新三合派要诀');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(4);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
