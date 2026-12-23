/**
 * B1467 永久锁：覆盖深化第十四波——平砂玉尺经（众水交衿）/地理辨惑（明堂水聚）各补规则。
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

describe('B1467 覆盖深化第十四波（平砂玉尺经/地理辨惑）', () => {
  it('锁1：PSCJ_012 众水交衿——water/two_waters_embrace', () => {
    const p = findRule('PSCJ_012');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['two_waters_embrace'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'two_waters_embrace'.*produced|two_waters_embrace.*label: '二水抱穴'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：DBH_044 明堂水聚——water/water_gathering', () => {
    const p = findRule('DBH_044');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['平砂玉尺经', '地理辨惑']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(3);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
