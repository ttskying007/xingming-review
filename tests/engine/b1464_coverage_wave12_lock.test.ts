/**
 * B1464 永久锁：覆盖深化第十二波——玉函经（过峡束气）/催官篇续（水绕明堂）各补第二规则。
 * 沿用防幽灵模式：token produced 登记 + 温和效果 + withRule≥2 + 幽灵基线不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');

function findRule(id: string) {
  const p = getAllPassages().find((x) => x.id === id);
  expect(p, `${id} 应在场`).toBeTruthy();
  return p!;
}

describe('B1464 覆盖深化第十二波（玉函经/催官篇续）', () => {
  it('锁1：YHJ_003 过峡束气——dragon/wasp_waist_pass', () => {
    const p = findRule('YHJ_003');
    const rule = p.rule!;
    expect(rule.dimension).toBe('dragon');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['wasp_waist_pass'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    // wasp_waist_pass 为 derived token（when 依赖 produced gorge_waist/guoxia_tight），registry 登记即可达
    expect(REGISTRY).toMatch(/token: 'wasp_waist_pass'/);
    expect(REGISTRY).toMatch(/h\('gorge_waist'\) \|\| h\('guoxia_tight'\)/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：CGXC_003 水绕明堂——water/water_wrapping', () => {
    const p = findRule('CGXC_003');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_wrapping'] });
    expect(rule.effect.scoreDelta).toBeGreaterThan(0);
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['玉函经', '催官篇续']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
