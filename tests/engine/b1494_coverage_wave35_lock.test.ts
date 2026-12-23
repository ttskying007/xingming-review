/**
 * B1494 永久锁：覆盖深化第三十五波——雪心赋主线五则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1494 覆盖深化第三十五波（雪心赋）', () => {
  it('锁1：XXF_018 水口关锁严密——water/guarded_water_mouth（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_018');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['guarded_water_mouth'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：XXF_021 水聚天心四水归堂——xue/mingtang_water 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_021');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_water'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：XXF_024 明堂如锅底掌心——xue/mingtang_present 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_024');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['mingtang_present'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：XQF_004 过峡剥换真假可明——dragon/dragon_peeling（produced）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XQF_004');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_peeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(REGISTRY).toMatch(/token: 'dragon_peeling'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：XQF_005 蜂腰鹤膝方是真格——dragon/wasp_waist_pass（derived）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XQF_005');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['wasp_waist_pass'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁6：覆盖矩阵推进——雪心赋 withRule≥5 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '雪心赋')!.withRule).toBeGreaterThanOrEqual(5);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
