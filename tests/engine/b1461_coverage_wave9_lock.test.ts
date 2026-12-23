/**
 * B1461 永久锁：覆盖深化第九波——地理啖蔗录两条新 token 首接通（水聚/弯环来水）。
 * 沿用防幽灵模式：token produced 登记 + 温和效果 + withRule≥3 + 幽灵基线不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

function findRule(id: string) {
  const p = getAllPassages().find((x) => x.id === id);
  expect(p, `${id} 应在场`).toBeTruthy();
  return p!;
}

describe('B1461 覆盖深化第九波（地理啖蔗录）', () => {
  it('锁1：DDZ_012 来水弯环——water/water_curved_incoming 首接通', () => {
    const p = findRule('DDZ_012');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_curved_incoming'.*produced|water_curved_incoming.*label: '弯环来水'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：DDZ_014 明堂水聚——water/water_gathering 首接通', () => {
    const p = findRule('DDZ_014');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_gathering'.*produced|water_gathering.*label: '水聚'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——地理啖蔗录 withRule≥3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '地理啖蔗录');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(3);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
