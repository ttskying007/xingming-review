/**
 * B1460 永久锁：覆盖深化第八波——地理辨正（双 token 负向）/天机赋（两水交合）各补第二规则。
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

describe('B1460 覆盖深化第八波（地理辨正/天机赋）', () => {
  it('锁1：地理辨正 DLBZ_020 直射反弓——water/双 token 负向（OR 任一即凶）', () => {
    const p = findRule('DLBZ_020');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_straight_incoming', 'reverse_bow_water'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_straight_incoming'.*produced|water_straight_incoming.*label: '直冲水'/);
    expect(REGISTRY).toMatch(/token: 'reverse_bow_water'.*produced|reverse_bow_water.*label: '反弓水'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：天机赋 TJF_019 两水交合——water/two_waters_embrace', () => {
    const p = findRule('TJF_019');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['two_waters_embrace'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'two_waters_embrace'.*produced|two_waters_embrace.*label: '二水抱穴'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['地理辨正', '天机赋']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
