/**
 * B1475 永久锁：覆盖深化第十九波——雪心赋补遗水法两则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1475 覆盖深化第十九波（雪心赋补遗）', () => {
  it('锁1：XQBY_011 直去反弓——water/[water_straight_incoming, reverse_bow_water] 负向', () => {
    const p = getAllPassages().find((x) => x.id === 'XQBY_011');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_straight_incoming', 'reverse_bow_water'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'water_straight_incoming'.*produced/);
    expect(REGISTRY).toMatch(/token: 'reverse_bow_water'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：XQBY_012 天门九曲——water/[wide_water_gate, water_curved_incoming] 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XQBY_012');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['wide_water_gate', 'water_curved_incoming'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toContain('yin');
    expect(REGISTRY).toMatch(/token: 'wide_water_gate'.*produced/);
    expect(REGISTRY).toMatch(/token: 'water_curved_incoming'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——雪心赋补遗 withRule≥4 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '雪心赋补遗');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(4);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });

  it('锁4：青囊序现状——always 总纲 + 已挂 feature_match；理气语不挂幽灵', () => {
    const qn = getAllPassages().filter((p) => p.source === '青囊序' && p.rule);
    expect(qn.length).toBe(2); // QNX_002 always 总纲 + QNX_010 water/feature_match（B1458）
    expect(qn.map((p) => p.rule!.condition.type).sort()).toEqual(['always', 'feature_match']);
    // QNX 雌雄/金龙/进神退神等玄空理气语无形语 token 可贴，维持不挂（诚实差距）
  });
});
