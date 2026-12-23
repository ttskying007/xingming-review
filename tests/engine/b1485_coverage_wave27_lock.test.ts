/**
 * B1485 永久锁：覆盖深化第二十七波——二十四山罗经坐山吉断四则（子/癸/艮/甲）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const MOUNTAINS = ['壬', '子', '癸', '丑', '艮', '寅', '甲', '卯', '乙', '辰', '巽', '巳', '丙', '午', '丁', '未', '坤', '申', '庚', '酉', '辛', '戌', '乾', '亥'];

describe('B1485 覆盖深化第二十七波（二十四山罗经 direction_match）', () => {
  const cases: Array<{ id: string; shan: string }> = [
    { id: 'ESSLJ_004', shan: '子' },
    { id: 'ESSLJ_006', shan: '癸' },
    { id: 'ESSLJ_010', shan: '艮' },
    { id: 'ESSLJ_014', shan: '甲' },
  ];

  for (const { id, shan } of cases) {
    it(`锁1：${id} ${shan}山吉断——facing/direction_match 单字山名`, () => {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p).toBeTruthy();
      const rule = p!.rule!;
      expect(rule.dimension).toBe('facing');
      expect(rule.condition.type).toBe('direction_match');
      expect(rule.condition.directions).toEqual([shan]);
      expect(MOUNTAINS).toContain(shan); // 二十四山单字山名值域
      expect(rule.effect.scoreDelta).toBe(3);
      expect(rule.applicableTo).toContain('yin');
      expect(isRuleConsumed(p!)).toBe(true);
    });
  }

  it('锁2：每坐山仅 1 条正面例——不双计分（壬卯辰亥子癸艮甲各唯一）', () => {
    const dm = getAllPassages().filter((p) => p.source === '二十四山罗经' && p.rule?.condition.type === 'direction_match' && p.rule.effect.scoreDelta > 0);
    const seen = new Set<string>();
    for (const p of dm) {
      const d = (p.rule!.condition as { directions: string[] }).directions;
      expect(d.length).toBe(1); // 兼向单字
      expect(MOUNTAINS).toContain(d[0]); // 单字山名值域
      expect(seen.has(d[0]), d[0] + ' 重复挂载').toBe(false);
      seen.add(d[0]);
    }
    expect(seen.size).toBe(20); // B1486 扩容后：壬卯辰亥+子癸艮甲+丑寅乙异丁未申庚酉辛戌乾
  });

  it('锁3：覆盖矩阵推进——二十四山罗经 withRule≥8 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '二十四山罗经');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(8);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
