/**
 * B1455 永久锁：覆盖深化第三波——灵城精义/山洋指迷各补第二规则。
 * 沿用 B1452-B1453 防幽灵模式：token produced 登记 + 温和效果 + withRule≥2 + 幽灵基线不变。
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

describe('B1455 覆盖深化第三波（灵城精义/山洋指迷）', () => {
  it('锁1：灵城精义 LCJY_005 过峡束气——dragon/dragon_peeling', () => {
    const rule = findRule('LCJY_005').rule!;
    expect(rule.dimension).toBe('dragon');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['dragon_peeling'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'dragon_peeling'.*produced|dragon_peeling.*label: '过峡剥换'/);
    expect(isRuleConsumed(findRule('LCJY_005'))).toBe(true);
  });

  it('锁2：山洋指迷 SYZM_017 微茫界水——water/water_embrace', () => {
    const rule = findRule('SYZM_017').rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_embrace'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_embrace'.*produced|water_embrace.*label: '水抱'/);
    expect(isRuleConsumed(findRule('SYZM_017'))).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['灵城精义', '山洋指迷']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
