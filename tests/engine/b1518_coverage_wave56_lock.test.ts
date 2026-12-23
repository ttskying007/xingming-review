/**
 * B1518 永久锁：覆盖深化第五十六波——地理人子须知三则 + taiji_halo_present 幽灵清理。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1518 覆盖深化第五十六波', () => {
  it('锁1：RZXZ_020 水聚天心——water/water_gathering_hall 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_020')!;
    expect(p.rule!.dimension).toBe('water');
    expect(p.rule!.condition).toEqual({ type: 'feature_match', features: ['water_gathering_hall'] });
    expect(p.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：RZXZ_025 平洋地——xue/flat_terrain 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_025')!;
    expect(p.rule!.condition).toEqual({ type: 'feature_match', features: ['flat_terrain'] });
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：RZXZ_026 以水为龙——water/water_wrapping 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'RZXZ_026')!;
    expect(p.rule!.condition).toEqual({ type: 'feature_match', features: ['water_wrapping'] });
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁4：幽灵清理——taiji_halo_present 全库归零（引擎零产出 token 禁挂）', () => {
    expect(read('src/engine/fengshui/passages/luantou_zhimi.ts')).not.toContain('taiji_halo_present');
    expect(read('src/engine/fengshui/passages/renzi_xuzhi.ts')).not.toContain('taiji_halo_present');
    expect(getAllPassages().filter((p) => p.rule && JSON.stringify(p.rule.condition).includes('taiji_halo_present'))).toHaveLength(0);
  });

  it('锁5：人子须知覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '地理人子须知')!.withRule).toBeGreaterThanOrEqual(14);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
