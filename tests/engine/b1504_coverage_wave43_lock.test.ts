/**
 * B1504 永久锁：覆盖深化第四十三波——地理正宗一则 + 催官篇两则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1504 覆盖深化第四十三波', () => {
  it('锁1：DZJ_004 老龙层层剥换渐生新——dragon/dragon_peeling 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'DZJ_004');
    expect(p!.rule!.dimension).toBe('dragon');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_peeling'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：CGP_016 关门十重锁王侯居——water/water_gate_locked 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'CGP_016');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gate_locked'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁3：CGP_017 弯曲环抱有情之水——water/water_curved_incoming 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'CGP_017');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_curved_incoming'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：覆盖矩阵推进——催官篇/地理正宗余池 withRule 推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '催官篇')!.withRule).toBeGreaterThanOrEqual(7);
    expect(rep.bySources.find((x) => x.source === '地理正宗')!.withRule).toBeGreaterThanOrEqual(9);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
