/**
 * B1519 永久锁：覆盖深化第五十七波——堪舆漫兴一则 + 幽灵 token 二次清理（全库归零扫描）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const allPassageFiles = [
  'src/engine/fengshui/passages/luantou_zhimi.ts',
  'src/engine/fengshui/passages/renzi_xuzhi.ts',
  'src/engine/fengshui/passages/pingsha_yuchi.ts',
  'src/engine/fengshui/passages/kanyu_manxing.ts',
];

describe('B1519 覆盖深化第五十七波', () => {
  it('锁1：KYMX_010 龙高虎低——dragon/dragon_tiger_balanced 正向', () => {
    const p = getAllPassages().find((x) => x.id === 'KYMX_010')!;
    expect(p.rule!.dimension).toBe('dragon');
    expect(p.rule!.condition).toEqual({ type: 'feature_match', features: ['dragon_tiger_balanced'] });
    expect(p.rule!.effect.scoreDelta).toBe(2);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：幽灵 token 全库归零（taiji_halo_present / ancestor_peak_majestic）', () => {
    for (const f of allPassageFiles) {
      expect(read(f)).not.toContain('taiji_halo_present');
      expect(read(f)).not.toContain('ancestor_peak_majestic');
    }
    expect(getAllPassages().filter((p) => p.rule && /taiji_halo_present|ancestor_peak_majestic/.test(JSON.stringify(p.rule.condition)))).toHaveLength(0);
  });

  it('锁3：堪舆漫兴覆盖矩阵推进且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    expect(rep.bySources.find((x) => x.source === '堪舆漫兴')!.withRule).toBeGreaterThanOrEqual(7);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
