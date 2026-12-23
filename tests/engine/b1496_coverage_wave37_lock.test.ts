/**
 * B1496 永久锁：覆盖深化第三十七波——平砂玉尺经三则 + 地理正宗一则（破百条里程碑）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1496 覆盖深化第三十七波', () => {
  it('锁1：PSCJ_033 水绕砂回拜舞联——water/water_wrapping 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_033');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_wrapping'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：PSCJ_036 众水朝堂注气凝神——water/water_gathering 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_036');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gathering'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：PSCJ_037 水交砂会见真龙入首——water/water_gathering_hall（derived 依赖链）正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_037');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gathering_hall'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(REGISTRY).toMatch(/token: 'water_gathering_hall'[\s\S]*?h\('water_gathering'\)[\s\S]*?h\('mingtang_present'\)/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：DLZZ_012 龙力尽气聚于末——xue/terrain_flat_gathering 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DLZZ_012');
    expect(p!.rule!.dimension).toBe('xue');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['terrain_flat_gathering'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁5：覆盖矩阵推进——平砂玉尺经 withRule≥9 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '平砂玉尺经')!.withRule).toBeGreaterThanOrEqual(9);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
