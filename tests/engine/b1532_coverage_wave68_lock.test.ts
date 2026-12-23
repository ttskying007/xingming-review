/**
 * B1532 永久锁：覆盖第六十八波——水龙经 SLJ 幽灵 token 改挂 3 条 + 撤除 2 条。
 *
 * 改挂（3 条）：SLJ_040 water_city_golden→water_wrapping（produced）+2/0.7；
 *              SLJ_043 water_jumping_away→water_straight_away（derived）-2/0.7；
 *              SLJ_044 full_body_embrace_water→two_waters_embrace（produced）+2/0.7。
 * 撤除（2 条）：SLJ_013 dragon_water_opposite、SLJ_014 dragon_water_mutual——registry/引擎均不可达，
 *              且龙水配合类语义无对应静态 token，诚实撤除（条文保留）。
 * 同书避重：water_wrapping/two_waters_embrace/water_straight_away/water_embrace 各仅一处持有（water_embrace=SLJ_007/SLJ_025 混挂历史遗留本波不动）。
 * 全文件红线：所有 SLJ rule |scoreDelta|≤4 且 confidence≤0.75（可达存量超限条目留待后续波降档）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1532 覆盖第六十八波（水龙经改挂与撤除）', () => {
  it('改挂 3 条精确匹配', () => {
    const all = getAllPassages();
    const a40 = all.find((x) => x.id === 'SLJ_040')!;
    expect(a40.rule!.condition.features).toEqual(['water_wrapping']);
    expect(a40.rule!.effect.scoreDelta).toBe(2);
    expect(a40.rule!.effect.confidence).toBe(0.7);
    const a43 = all.find((x) => x.id === 'SLJ_043')!;
    expect(a43.rule!.condition.features).toEqual(['water_straight_away']);
    expect(a43.rule!.effect.scoreDelta).toBe(-2);
    expect(a43.rule!.effect.confidence).toBe(0.7);
    const a44 = all.find((x) => x.id === 'SLJ_044')!;
    expect(a44.rule!.condition.features).toEqual(['two_waters_embrace']);
    expect(a44.rule!.effect.scoreDelta).toBe(2);
    expect(a44.rule!.effect.confidence).toBe(0.7);
  });

  it('撤除 2 条 NO_RULE 且条文保留', () => {
    for (const id of ['SLJ_013', 'SLJ_014']) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p.rule).toBeUndefined();
      expect(p.text.length).toBeGreaterThan(8);
    }
  });

  it('同书避重：本波改挂 token 在水龙经各仅一处', () => {
    const counts: Record<string, number> = { water_wrapping: 0, two_waters_embrace: 0, water_straight_away: 0 };
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('SLJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      for (const f of p.rule.condition.features as string[]) {
        if (f in counts) counts[f]!++;
      }
    }
    expect(counts.water_wrapping).toBe(1);
    expect(counts.two_waters_embrace).toBe(1);
    expect(counts.water_straight_away).toBe(1);
  });

  it('水龙经幽灵 token 不回潮', () => {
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
