/**
 * B1457 永久锁：覆盖深化第五波——堪舆漫兴（yin）/宅法举隅（yang 负向）各补第二规则。
 * 沿用防幽灵模式：token produced 登记 + 温和效果 + withRule≥2 + 幽灵基线不变。
 * 首次覆盖 yang 通道负向（sha_road_rush，xingjia_environs.ts 实产）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const REGISTRY = readFileSync(resolve(__dirname, '../../src/engine/fengshui/feature_registry.ts'), 'utf-8');
const XINGJIA = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yang/xingjia_environs.ts'), 'utf-8');

function findRule(id: string) {
  const p = getAllPassages().find((x) => x.id === id);
  expect(p, `${id} 应在场`).toBeTruthy();
  return p!;
}

describe('B1457 覆盖深化第五波（堪舆漫兴/宅法举隅）', () => {
  it('锁1：堪舆漫兴 KYMX_013 真水口——water/water_gate_locked', () => {
    const rule = findRule('KYMX_013').rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_gate_locked'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_gate_locked'.*produced|water_gate_locked.*label: '水口关锁'/);
    expect(isRuleConsumed(findRule('KYMX_013'))).toBe(true);
  });

  it('锁2：宅法举隅 ZFJY_010 当门冲对——overall/sha_road_rush（yang 负向）', () => {
    const p = findRule('ZFJY_010');
    const rule = p.rule!;
    expect(rule.dimension).toBe('overall');
    expect(rule.applicableTo).toContain('yang');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['sha_road_rush'] });
    expect(rule.effect.scoreDelta).toBeLessThan(0); // 忌条文=负向
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    // 实产路径源码断言（xingjia_environs.ts push sha_road_rush）
    expect(XINGJIA).toContain("features.push('road_rush', 'sha_road_rush')");
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['堪舆漫兴', '宅法举隅']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
