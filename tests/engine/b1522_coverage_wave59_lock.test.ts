/**
 * B1521 系列永久锁：覆盖第五十九波——催官篇幽灵条文 B 档改挂第二批（2 条）。
 *
 * - GEN_WATERA_032 朝拜水: worshipping_water(幽灵) → water_curved_incoming(registry L79 produced, water_extended.ts)
 * - GEN_WATERA_046 牵牛水: pulling_ox_water(幽灵) → water_straight_away(registry L302 derived, 底层 water_straight_incoming/wide_water_gate 有产出)
 *   两条均由 ['yin','yang'] 收窄为 ['yin']（阴宅水法条文；阳宅侧无产出链）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const EXPECT: Array<{ id: string; token: string; delta: number; conf: number; src: string }> = [
  { id: 'GEN_WATERA_032', token: 'water_curved_incoming', delta: 2, conf: 0.7, src: 'genWaterA.ts' },
  { id: 'GEN_WATERA_046', token: 'water_straight_away', delta: -2, conf: 0.7, src: 'genWaterA.ts' },
];

const REGISTRY_TOKENS = new Set(
  [...read('src/engine/fengshui/feature_registry.ts').matchAll(/token: '([a-z_]+)'/g)].map((m) => m[1]),
);

describe('B1522 覆盖第五十九波（催官篇幽灵改挂 2）', () => {
  for (const e of EXPECT) {
    it(`${e.id} 挂 registry 可达 token ${e.token} 且限阴宅`, () => {
      const p = getAllPassages().find((x) => x.id === e.id);
      expect(p).toBeDefined();
      const feats = (p!.rule!.condition as { features: string[] }).features;
      expect(feats).toContain(e.token);
      expect(p!.rule!.effect.scoreDelta).toBe(e.delta);
      expect(p!.rule!.effect.confidence).toBe(e.conf);
      expect(REGISTRY_TOKENS.has(e.token)).toBe(true);
      expect(p!.rule!.applicableTo).toEqual(['yin']);
    });
  }

  it('旧幽灵 token 不回潮（本波两条）', () => {
    const body = read('src/engine/fengshui/passages/generated/genWaterA.ts');
    expect(body.includes("'worshipping_water'")).toBe(false);
    expect(body.includes("'pulling_ox_water'")).toBe(false);
  });
});
