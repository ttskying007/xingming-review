/**
 * B1472 永久锁：覆盖深化第十七波——平沙玉尺辨伪漏髓凶水 + 穴情宝鉴平洋水证。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1472 覆盖深化第十七波', () => {
  it('锁1：PSBW_009 直泻漏髓——water/water_straight_outflow 负向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSBW_009');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_straight_outflow'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_straight_outflow'/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：XQBJ_016 平洋水证——water/[water_wrapping, water_gathering] 双 token OR', () => {
    const p = getAllPassages().find((x) => x.id === 'XQBJ_016');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_wrapping', 'water_gathering'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_wrapping'.*produced/);
    expect(REGISTRY).toMatch(/token: 'water_gathering'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['平沙玉尺辨伪', '穴情宝鉴']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, name).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(3);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
