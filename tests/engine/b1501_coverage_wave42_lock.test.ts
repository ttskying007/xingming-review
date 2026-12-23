/**
 * B1501 永久锁：覆盖深化第四十二波——披肝露胆经水口一则。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1501 覆盖深化第四十二波', () => {
  it('锁1：PGLDJ_013 水口关锁严密如门户紧闭——water/water_gate_locked 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'PGLDJ_013');
    expect(p!.rule!.dimension).toBe('water');
    expect(p!.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gate_locked'] });
    expect(p!.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁2：覆盖矩阵推进——披肝露胆经 withRule 增量且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '披肝露胆经')!.withRule).toBeGreaterThanOrEqual(5);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
