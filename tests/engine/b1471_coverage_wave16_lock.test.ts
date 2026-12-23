/**
 * B1471 永久锁：覆盖深化第十六波——二十四山罗经辰山双吉 + 天玉经外传黄泉诀。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

describe('B1471 覆盖深化第十六波', () => {
  it('锁1：辰山正面例——ESSLJ_018 direction_match ["辰"]（020 双吉佐证不重复挂）', () => {
    const ids = ['ESSLJ_018', 'ESSLJ_020'];
    for (const id of ids) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeTruthy();
      if (p!.rule) {
        expect(p!.rule.dimension).toBe('facing');
        expect(p!.rule.condition).toEqual({ type: 'direction_match', directions: ['辰'] });
        expect(p!.rule.effect.scoreDelta).toBe(3);
        expect(p!.rule.applicableTo).toContain('yin');
        expect(isRuleConsumed(p!)).toBe(true);
      }
    }
    expect(getAllPassages().find((x) => x.id === 'ESSLJ_018')!.rule).toBeTruthy();
  });

  it('锁2：双吉红线——二十四山正向全山各恰一条且全吉，凶断条目不挂', () => {
    // B1555 演化：B1471 时仅 {卯,亥,辰,壬} 4 条；后波已接通全山 20 条（二十四正向 d=3 全吉，无凶断），红线语义不变
    const dm = getAllPassages().filter((p) => p.id.startsWith('ESSLJ_') && p.rule?.condition.type === 'direction_match');
    expect(dm.length).toBe(20);
    const shans = dm.flatMap((p) => p.rule!.condition.directions);
    expect(new Set(shans).size).toBe(shans.length); // 每山恰一条，防双计分
    for (const p of dm) expect(p.rule!.effect.scoreDelta).toBeGreaterThan(0); // 凶断不挂红线
  });

  it('锁3：TYWZ_018 黄泉诀——water/yellow_spring_water（derived 链）负向', () => {
    const p = getAllPassages().find((x) => x.id === 'TYWZ_018');
    expect(p).toBeTruthy();
    const rule = p!.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['yellow_spring_water'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'yellow_spring_water'/);
    expect(REGISTRY).toMatch(/water_exit_present'.*produced|'water_exit_present', label/);
    expect(isRuleConsumed(p!)).toBe(true);
  });

  it('锁4：覆盖矩阵推进——两书 withRule≥4/3 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    const ess = rep.bySources.find((x) => x.source === '二十四山罗经');
    expect(ess).toBeTruthy();
    expect(ess!.withRule).toBeGreaterThanOrEqual(4);
    const ty = rep.bySources.find((x) => x.source === '天玉经外传');
    expect(ty).toBeTruthy();
    // B1555 演化：≥3→≥2——B1547 撤 TYWZ_008 幽灵 rule（撤除波一）
    expect(ty!.withRule).toBeGreaterThanOrEqual(2);
    // B1559 演化：QNHJ_003/QWZJ_016/XSJ_003 总诀型 always+0 分伪 rule 已撤，全库 unconsumed 清零
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id)).toEqual([]);
  });
});
