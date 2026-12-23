/**
 * B1521 永久锁：覆盖深化第五十八波——催官篇幽灵条文 B 档改挂（3 条）。
 *
 * B1520 全量审计（docs/数据完整性报告_B1520_阴宅条文幽灵token全量审计.md）后续修复首波：
 * - DX_044 腾龙跃起: leaping_dragon(幽灵) → dragon_alive(registry L120, dragon_classify.ts 产出)
 * - SX_044 罗城砂:   outer_wall_sand(幽灵) → enclosed_feeling(registry produced)
 * - SX_045 水口贵砂: water_gate_guardian_peaks(幽灵) → water_gate_locked(registry produced)
 * 全部收敛至 |scoreDelta|≤4 / confidence≤0.7。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const EXPECT: Array<{ id: string; token: string; delta: number; conf: number; src: string }> = [
  { id: 'DX_044', token: 'dragon_alive', delta: 2, conf: 0.7, src: 'dragon_method_expanded.ts' },
  { id: 'SX_044', token: 'enclosed_feeling', delta: 2, conf: 0.7, src: 'sand_method_expanded.ts' },
  { id: 'SX_045', token: 'water_gate_locked', delta: 2, conf: 0.7, src: 'sand_method_expanded.ts' },
];

const REGISTRY_TOKENS = new Set(
  [...read('src/engine/fengshui/feature_registry.ts').matchAll(/token: '([a-z_]+)'/g)].map((m) => m[1]),
);

describe('B1521 覆盖第五十八波（催官篇幽灵改挂）', () => {
  for (const e of EXPECT) {
    it(`${e.id} 挂 registry 可达 token ${e.token}`, () => {
      const p = getAllPassages().find((x) => x.id === e.id);
      expect(p).toBeDefined();
      expect(p!.rule?.condition).toMatchObject({ type: 'feature_match' });
      expect((p!.rule!.condition as { features: string[] }).features).toContain(e.token);
      expect(p!.rule!.effect.scoreDelta).toBe(e.delta);
      expect(p!.rule!.effect.confidence).toBe(e.conf);
      expect(REGISTRY_TOKENS.has(e.token)).toBe(true);
      expect(p!.rule!.applicableTo).toContain('yin');
    });
  }

  it('旧幽灵 token 不回潮（本波三条）', () => {
    const body = read('src/engine/fengshui/passages/dragon_method_expanded.ts')
      + read('src/engine/fengshui/passages/sand_method_expanded.ts');
    expect(body.includes("'leaping_dragon'")).toBe(false);
    expect(body.includes("'outer_wall_sand'")).toBe(false);
    expect(body.includes("'water_gate_guardian_peaks'")).toBe(false);
  });

  it('消费链验证：feature_match 幽灵守门（isRuleConsumed 不校验可达性的前提下以 registry 白名单为准）', () => {
    for (const e of EXPECT) {
      const p = getAllPassages().find((x) => x.id === e.id);
      const feats = (p!.rule!.condition as { features: string[] }).features;
      for (const f of feats) expect(REGISTRY_TOKENS.has(f)).toBe(true);
    }
  });
});
