/**
 * B1533 永久锁：覆盖第六十九波——水龙经可达存量 Δ/confidence 红线钳位 26 条。
 *
 * 红线（B1518 起）：PassageRule |scoreDelta|≤4 且 confidence≤0.75。
 * 本波对水龙经 29 条存量 rule 中 26 条超限执行机械钳位：Δ>4→4、Δ<-4→-4、c>0.75→0.75（正向/负向区分度保留在 ±4 内原值）。
 * 抽样：SLJ_008 -10/0.95→-4/0.75（反弓水大凶钳位）、SLJ_012 +10/0.9→+4/0.75（天心水大吉钳位）、
 *       SLJ_019 +10/0.95→+4/0.75（三 token any-match）、SLJ_021 -5/0.75→-4/0.75。
 * 幽灵断言沿用 b1532（19 token 不回潮）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1533 覆盖第六十九波（水龙经 Δ/conf 钳位）', () => {
  it('抽样 4 条钳位精确匹配', () => {
    const all = getAllPassages();
    const cases: Array<[string, number, number]> = [
      ['SLJ_008', -4, 0.75],
      ['SLJ_012', 4, 0.75],
      ['SLJ_019', 4, 0.75],
      ['SLJ_021', -4, 0.75],
    ];
    for (const [id, d, c] of cases) {
      const p = all.find((x) => x.id === id)!;
      expect(p.rule!.effect.scoreDelta).toBe(d);
      expect(p.rule!.effect.confidence).toBe(c);
    }
  });

  it('水龙经全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('SLJ_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(29);
  });

  it('b1532 幽灵 token 沿用不回潮', () => {
    const gone = ['dragon_water_opposite', 'dragon_water_mutual', 'water_city_golden', 'water_jumping_away',
      'full_body_embrace_water', 'mountain_water_harmony', 'water_bay_present', 'worship_water_approaching',
      'through_hall_water', 'nine_curves_water', 'return_dragon_water', 'back_embracing_water',
      'two_waters_merge_front', 'water_splitting_front', 'underground_water_present', 'back_water_wrapping',
      'elevated_pool_clear', 'peach_blossom_water', 'three_fork_water_front'];
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('SLJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      const feats = p.rule.condition.features as string[];
      for (const g of gone) expect(feats).not.toContain(g);
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
