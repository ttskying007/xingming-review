/**
 * B1528 永久锁：覆盖第六十四波——地理五诀混挂收敛与撤除（5 条）。
 *
 * DLWJ_006 寻龙四合  收敛 [ancestral_mountain_grand, dragon_peeling, guarded_pass]
 *                    → [dragon_peeling(produced), guoxia_tight(derived)]，Δ9→+2/0.7
 * DLWJ_007 入首端正  撤 rule（registry 无入首端正 token，无据不挂诚实撤除），条文保留
 * DLWJ_011 穴犯八凶  移除幽灵 spear_shaped_peak，保留 [wind_exposed, road_rush]，Δ-9→-2/0.7
 * DLWJ_016 凶砂      移除幽灵 reversed_sand，保留 [peeping_sand]，Δ-7→-2/0.7
 * DLWJ_020 水犯八凶  移除幽灵 head_pouring_water（不反向挂 yellow_spring_water：淋头≠黄泉），保留可达两 token，Δ-9→-2/0.7
 * DLWJ_047 龙真穴的  收敛 [ancestral_mountain_grand, dragon_undulating, entry_head_upright] → [dragon_undulating]，Δ8→+2/0.7（波内同 token 顺带收敛）
 * 总条文数 8046 不变。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1528 覆盖第六十四波（地理五诀混挂收敛）', () => {
  it('DLWJ_006/011/016/020 features 精确匹配且 Δ±2/0.7', () => {
    const cases: Array<[string, string[], number]> = [
      ['DLWJ_006', ['dragon_peeling', 'guoxia_tight'], 2],
      ['DLWJ_011', ['wind_exposed', 'road_rush'], -2],
      ['DLWJ_016', ['peeping_sand'], -2],
      ['DLWJ_020', ['reverse_bow_water', 'foot_cutting_water'], -2],
      ['DLWJ_047', ['dragon_undulating'], 2],
    ];
    for (const [id, feats, delta] of cases) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p).toBeDefined();
      expect(p.rule!.condition.features).toEqual(feats);
      expect(p.rule!.effect.scoreDelta).toBe(delta);
      expect(p.rule!.effect.confidence).toBe(0.7);
    }
  });

  it('DLWJ_007 rule 撤除、条文保留', () => {
    const p = getAllPassages().find((x) => x.id === 'DLWJ_007')!;
    expect(p).toBeDefined();
    expect(p.rule).toBeUndefined();
    expect(p.text).toContain('入首之龙');
  });

  it('本波幽灵 token 不回潮（地理五诀内）', () => {
    const gone = ['spear_shaped_peak', 'reversed_sand', 'head_pouring_water', 'entry_head_upright'];
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('DLWJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      const feats = p.rule.condition.features as string[];
      for (const g of gone) expect(feats).not.toContain(g);
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
