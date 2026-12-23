/**
 * B1462 永久锁：覆盖深化第十波——披肝露胆经两条新接通（明堂水 xue 维度 / 二水抱穴）。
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

describe('B1462 覆盖深化第十波（披肝露胆经）', () => {
  it('锁1：PGLDJ_008 微茫水合交——xue/mingtang_water 首接通', () => {
    const p = findRule('PGLDJ_008');
    const rule = p.rule!;
    expect(rule.dimension).toBe('xue');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['mingtang_water'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'mingtang_water'.*produced|mingtang_water.*label: '明堂有水'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：PGLDJ_014 两水合掌——water/two_waters_embrace', () => {
    const p = findRule('PGLDJ_014');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['two_waters_embrace'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——披肝露胆经 withRule≥3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '披肝露胆经');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(3);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
