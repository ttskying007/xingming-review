/**
 * B1487 永久锁：覆盖深化第二十九波——阳宅十书十集全水渠一则。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1487 覆盖深化第二十九波（阳宅十书十集全）', () => {
  it('锁1：YZSJQ_002 左右水长渠——water/water_embrace 正向、意图域 [yin,yang]', () => {
    const p = getAllPassages().find((x) => x.id === 'YZSJQ_002');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_embrace'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(rule.applicableTo).toEqual(expect.arrayContaining(['yin', 'yang'])); // B1470 意图域口径
    expect(REGISTRY).toMatch(/token: 'water_embrace'.*produced/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：覆盖矩阵推进——阳宅十书十集全 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '阳宅十书十集全');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(2);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });

  it('锁3：宫位水池语诚实维持——YZSJQ_001/003 西北乾宫/西边水池为宫位断不挂', () => {
    // 宫位吉凶非坐向 direction_match 语义、亦无地形 token——据实不挂（B1487 复核）
    expect(getAllPassages().find((x) => x.id === 'YZSJQ_001')!.rule).toBeFalsy();
  });
});
