/**
 * B1459 永久锁：覆盖深化第七波——二十四山罗经分金第二/三规则（卯/亥坐山正面例）。
 * 双吉一致性红线：同坐山多兼向条文必须全部为吉才可挂正向（'卯'：015/019 双吉；'亥'：047/048 双吉），
 * 避免同坐山吉凶冲突导致 direction_match 误报。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

function findRule(id: string) {
  const p = getAllPassages().find((x) => x.id === id);
  expect(p, `${id} 应在场`).toBeTruthy();
  return p!;
}

describe('B1459 覆盖深化第七波（二十四山罗经分金）', () => {
  it('锁1：ESSLJ_015 卯山分金——facing/direction_match [卯]', () => {
    const p = findRule('ESSLJ_015');
    expect(p.rule!.dimension).toBe('facing');
    expect(p.rule!.condition).toEqual({ type: 'direction_match', directions: ['卯'] });
    expect(p.rule!.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(p.rule!.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(p.rule!.effect.confidence).toBeLessThanOrEqual(0.75);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：ESSLJ_047 亥山分金——facing/direction_match [亥]', () => {
    const p = findRule('ESSLJ_047');
    expect(p.rule!.dimension).toBe('facing');
    expect(p.rule!.condition).toEqual({ type: 'direction_match', directions: ['亥'] });
    expect(p.rule!.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(p.rule!.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(p.rule!.effect.confidence).toBeLessThanOrEqual(0.75);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：双吉一致性——「卯」「亥」坐山所有分金条文语义同吉且 withRule≥3 + 幽灵基线不变', () => {
    const all = getAllPassages();
    // '卯'：015（兼乙吉）与 019（兼甲吉）均为吉，无凶条文同坐山
    // B1555 演化：GEN 生成波（B1461+）为他书新增卯山/亥山条文（他书吉凶分歧属正常），锁3 原意限定 ESSLJ 族内一致性
    const mao = all.filter((p) => p.text.startsWith('卯山') && p.source === '二十四山罗经');
    expect(mao.map((p) => p.id).sort()).toEqual(['ESSLJ_015', 'ESSLJ_019'].sort());
    // '亥'：047（兼乾吉）与 048（兼壬吉）均为吉
    const hai = all.filter((p) => p.text.startsWith('亥山') && p.source === '二十四山罗经');
    expect(hai.map((p) => p.id).sort()).toEqual(['ESSLJ_047', 'ESSLJ_048'].sort());
    const rep = runCoverageAudit();
    const s = rep.bySources.find((x) => x.source === '二十四山罗经');
    expect(s).toBeTruthy();
    expect(s!.withRule).toBeGreaterThanOrEqual(3);
    expect(s!.ruleUnconsumed).toBe(0);
    const bad = all.filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
