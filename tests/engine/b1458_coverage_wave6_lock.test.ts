/**
 * B1458 永久锁：覆盖深化第六波——青乌经（龙起）/青囊序（直冲水负向）各补第二规则。
 * 沿用防幽灵模式：token produced 登记 + 温和效果 + withRule≥2 + 幽灵基线不变。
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

describe('B1458 覆盖深化第六波（青乌经/青囊序）', () => {
  it('锁1：青乌经 QWJ_004 龙马腾起——dragon/dragon_undulating', () => {
    const rule = findRule('QWJ_004').rule!;
    expect(rule.dimension).toBe('dragon');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['dragon_undulating'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'dragon_undulating'.*produced|dragon_undulating.*label: '龙起伏'/);
    expect(isRuleConsumed(findRule('QWJ_004'))).toBe(true);
  });

  it('锁2：青囊序 QNX_010 直射直流家业退——water/water_straight_incoming（负向）', () => {
    const p = findRule('QNX_010');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_straight_incoming'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0); // 凶条文=负向
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_straight_incoming'.*produced|water_straight_incoming.*label: '直冲水'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['青乌经', '青囊序']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
