/**
 * B1517 永久锁：覆盖深化第五十五波——平砂玉尺经三则 + 峦头指迷/阳宅指南据实不挂登记。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1517 覆盖深化第五十五波', () => {
  it('锁1：PSCJ_035 横弓环抱——water/water_embrace 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_035')!;
    expect(p.rule!.dimension).toBe('water');
    expect(p.rule!.condition).toEqual({ type: 'feature_match', features: ['water_embrace'] });
    expect(p.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：PSCJ_047 城门水口——water/guarded_water_mouth 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_047')!;
    expect(p.rule!.condition).toEqual({ type: 'feature_match', features: ['guarded_water_mouth'] });
    expect(p.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：PSCJ_066 伏元归气——dragon/enclosed_feeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PSCJ_066')!;
    expect(p.rule!.dimension).toBe('dragon');
    expect(p.rule!.condition).toEqual({ type: 'feature_match', features: ['enclosed_feeling'] });
    expect(p.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁4：平砂玉尺经覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '平砂玉尺经')!.withRule).toBeGreaterThanOrEqual(14);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
