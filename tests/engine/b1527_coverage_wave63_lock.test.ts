/**
 * B1527 永久锁：覆盖第六十三波——撼龙经幽灵 token B 档改挂（5 条，Δ→+2/0.7）。
 *
 * HLJ_004 逢水而住  branch_dragon_water_stop → crossing_water_stops_dragon（water_method.ts 产出/derived）
 * HLJ_031 一重缠一重关 wrapping_mountains_layers → tight_enclosure（derived）
 * HLJ_033 过峡有护  guarded_pass → guoxia_tight（derived；wasp_waist_pass 已被 B1525 XXF_008 占用，同书避重）
 * HLJ_038 罗星水口  luo_star_at_water_gate → guarded_water_mouth（derived；water_gate_locked 已被同书 HLJ_037 占用）
 * HLJ_044 明堂停潴水 bright_hall_flat+water_pooling → mingtang_present（produced）
 * 全部条文文本保留；总条文数 8046 不变。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const EXPECT: Record<string, string[]> = {
  HLJ_004: ['crossing_water_stops_dragon'],
  HLJ_031: ['tight_enclosure'],
  HLJ_033: ['guoxia_tight'],
  HLJ_038: ['guarded_water_mouth'],
  HLJ_044: ['mingtang_present'],
};

const GONE = ['branch_dragon_water_stop', 'wrapping_mountains_layers', 'guarded_pass',
  'luo_star_at_water_gate', 'bright_hall_flat', 'water_pooling'];

describe('B1527 覆盖第六十三波（撼龙经幽灵改挂 5 条）', () => {
  it('5 条改挂 token 精确匹配且 Δ+2/0.7', () => {
    for (const [id, feats] of Object.entries(EXPECT)) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p).toBeDefined();
      expect(p.rule!.condition.features).toEqual(feats);
      expect(p.rule!.effect.scoreDelta).toBe(2);
      expect(p.rule!.effect.confidence).toBe(0.7);
      expect(p.rule!.condition.type).toBe('feature_match');
    }
  });

  it('旧幽灵 token 不回潮（全库）', () => {
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('HLJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      const feats = p.rule.condition.features as string[];
      for (const g of GONE) {
        if (feats.includes(g)) {
          throw new Error(`幽灵 token ${g} 回潮于 ${p.id}`);
        }
      }
    }
  });

  it('条文总数不缩水（撤改挂不删文）', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
