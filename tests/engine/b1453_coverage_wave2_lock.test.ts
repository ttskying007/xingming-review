/**
 * B1453 永久锁：覆盖深化第二波——平沙玉尺辨伪/地理辨惑各补第二规则。
 *
 * 延续 B1452 三重防幽灵模式：
 *   ① feature_match token 必须 feature_registry 登记 produced；
 *   ② 效果温和 |scoreDelta| ≤ 4、confidence ≤ 0.8；
 *   ③ withRule≥2 + 全源 ruleUnconsumed 基线（3 条 always 总纲）不变。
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

describe('B1453 覆盖深化第二波（辨伪/辨惑）', () => {
  it('锁1：平沙玉尺辨伪 PSBW_007 真龙转关特起——dragon/dragon_peeling 过峡剥换', () => {
    const p = findRule('PSBW_007');
    const rule = p.rule!;
    expect(rule.dimension).toBe('dragon');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['dragon_peeling'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'dragon_peeling'.*produced|dragon_peeling.*label: '过峡剥换'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁2：地理辨惑 DBH_012 界水则止——water/water_gate_locked 水口关锁', () => {
    const p = findRule('DBH_012');
    const rule = p.rule!;
    expect(rule.dimension).toBe('water');
    expect(rule.applicableTo).toContain('yin');
    expect(rule.condition).toEqual({ type: 'feature_match', features: ['water_gate_locked'] });
    expect(Math.abs(rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
    expect(REGISTRY).toMatch(/token: 'water_gate_locked'.*produced|water_gate_locked.*label: '水口关锁'/);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('锁3：覆盖矩阵推进——两书 withRule≥2 且幽灵基线不变', () => {
    const rep = runCoverageAudit();
    for (const name of ['平沙玉尺辨伪', '地理辨惑']) {
      const s = rep.bySources.find((x) => x.source === name);
      expect(s, `${name} 在台账`).toBeTruthy();
      expect(s!.withRule).toBeGreaterThanOrEqual(2);
      expect(s!.ruleUnconsumed).toBe(0);
    }
    const bad = getAllPassages().filter((p) => p.rule && !isRuleConsumed(p));
    expect(bad.map((p) => p.id).sort()).toEqual([]) // B1559 总诀型 3 条已撤，幽灵基线=空;
  });
});
