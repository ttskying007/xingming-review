/**
 * B1490 永久锁：覆盖深化第三十一波——山洋指迷入首/界水两则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1490 覆盖深化第三十一波（山洋指迷）', () => {
  it('锁1：SYZM_013 入首细嫩如蜂入巢——dragon/wasp_waist_pass（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'SYZM_013');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('dragon');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['wasp_waist_pass'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(rule.effect.scoreDelta).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'wasp_waist_pass'/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：SYZM_021 界水则止——xue/crossing_water_stops_dragon（derived 依赖链）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'SYZM_021');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('xue');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['crossing_water_stops_dragon'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(rule.effect.scoreDelta).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'crossing_water_stops_dragon'[\s\S]*?h\('water_exit_present'\)/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——山洋指迷 withRule≥3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '山洋指迷');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(3);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
