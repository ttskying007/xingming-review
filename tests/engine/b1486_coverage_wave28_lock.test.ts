/**
 * B1486 永久锁：覆盖深化第二十八波——二十四山罗经坐山吉断十二则（丑寅乙巽丁未申庚酉辛戌乾）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const MOUNTAINS = ['壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥'];
const EXPECTED_SHANS = ['壬', '卯', '辰', '亥', '子', '癸', '艮', '甲', '丑', '寅', '乙', '巽', '丁', '未', '申', '庚', '酉', '辛', '戌', '乾'];

describe('B1486 覆盖深化第二十八波（二十四山罗经 direction_match）', () => {
  const cases: Array<{ id: string; shan: string }> = [
    { id: 'ESSLJ_008', shan: '丑' },
    { id: 'ESSLJ_011', shan: '寅' },
    { id: 'ESSLJ_017', shan: '乙' },
    { id: 'ESSLJ_022', shan: '巽' },
    { id: 'ESSLJ_029', shan: '丁' },
    { id: 'ESSLJ_032', shan: '未' },
    { id: 'ESSLJ_035', shan: '申' },
    { id: 'ESSLJ_038', shan: '庚' },
    { id: 'ESSLJ_039', shan: '酉' },
    { id: 'ESSLJ_042', shan: '辛' },
    { id: 'ESSLJ_043', shan: '戌' },
    { id: 'ESSLJ_046', shan: '乾' },
  ];

  for (const { id, shan } of cases) {
    it(`锁1：${id} ${shan}山吉断——facing/direction_match 单字山名`, () => {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p).toBeTruthy();
      const rule = p!.rule!;
      expect(rule.dimension).toBe('facing');
      expect(rule.condition.type).toBe('direction_match');
      expect(rule.condition.directions).toEqual([shan]);
      expect(MOUNTAINS).toContain(shan);
      expect(rule.effect.scoreDelta).toBe(3);
      expect(rule.applicableTo).toContain('yin');
      expect(isRuleConsumed(p!)).toBe(true);
    });
  }

  it('锁2：每坐山仅 1 条正面例——罗经内 20 坐山各唯一不双计分', () => {
    const dm = getAllPassages().filter((p) => p.source === '二十四山罗经' && p.rule?.condition.type === 'direction_match' && p.rule.effect.scoreDelta > 0);
    const seen = new Set<string>();
    for (const p of dm) {
      const d = (p.rule!.condition as { directions: string[] }).directions;
      expect(d.length).toBe(1);
      expect(MOUNTAINS).toContain(d[0]);
      expect(seen.has(d[0]), d[0] + ' 重复挂载').toBe(false);
      seen.add(d[0]);
    }
    expect(seen.size).toBe(20);
    expect([...seen].sort()).toEqual([...EXPECTED_SHANS].sort());
  });

  it('锁3：覆盖矩阵推进——二十四山罗经 withRule≥20 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '二十四山罗经');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(20);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
