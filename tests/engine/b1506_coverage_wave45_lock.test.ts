/**
 * B1506 永久锁：覆盖深化第四十五波——雪心赋两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1506 覆盖深化第四十五波', () => {
  it('锁1：XXF_019 水要弯曲环抱不欲直冲——water/water_curved_incoming 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_019');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：XXF_026 山贵起伏起伏则龙活——dragon/dragon_lively 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_026');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_lively'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——雪心赋 withRule 推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '雪心赋')!.withRule).toBeGreaterThanOrEqual(8);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
