/**
 * B1479 永久锁：覆盖深化第二十二波——平砂玉尺经 + 地理辨正。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1479 覆盖深化第二十二波', () => {
  it('锁1：PSCJ_015 逆水直冲虚花——water/water_straight_incoming 负向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_015');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_straight_incoming'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_straight_incoming'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：DLBZ_019 平洋水绕为真——water/[water_wrapping, water_embrace] 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DLBZ_019');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_wrapping', 'water_embrace'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_wrapping'.*produced/);
    expect(REGISTRY).toMatch(/token: 'water_embrace'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——平砂玉尺经/地理辨正 withRule≥4 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const src of ['平砂玉尺经', '地理辨正']) {
      const s = rep.bySources.find((x) => x.source === src);
      expect(s, src).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(4);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
