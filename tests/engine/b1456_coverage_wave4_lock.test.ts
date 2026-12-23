/**
 * B1456 永久锁：覆盖深化第四波——雪心赋补遗/穴情宝鉴各补第二规则。
 * 沿用 B1452-B1455 防幽灵模式：token produced 登记 + 温和效果 + withRule≥2 + 幽灵基线不变。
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

describe('B1456 覆盖深化第四波（雪心赋补遗/穴情宝鉴）', () => {
  it('锁1：雪心赋补遗 XQBY_010 水抱有情——water/water_embrace', () => {
    const rule = findRule('XQBY_010').rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_embrace'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_embrace'.*produced|water_embrace.*label: '水抱'/);
    expect(isRuleConsumed(findRule('XQBY_010'))).toBe(true);
  });

  it('锁2：穴情宝鉴 XQBJ_022 五者全备——xue/mingtang_present', () => {
    const rule = findRule('XQBJ_022').rule!;
    expect(rule.dimension).toBe('xue');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'mingtang_present'.*produced|mingtang_present.*label: '明堂'/);
    expect(isRuleConsumed(findRule('XQBJ_022'))).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['雪心赋补遗', '穴情宝鉴']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
