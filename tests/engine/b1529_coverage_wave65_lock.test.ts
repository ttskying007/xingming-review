/**
 * B1529 永久锁：覆盖第六十五波——催官篇（dragon_method_expanded）幽灵 token 改挂 3 + 撤 2。
 *
 * DX_008 贵龙穿心出   center_vein_piercing → 撤 rule（registry 无穿心 token，同书 dragon_alive 已被 DX_044 占用），条文保留
 * DX_009 直龙枪箭     dragon_straight_no_turn → 撤 rule（负向语义无 registry token，不反向挂正向），条文保留
 * DX_013 蜂腰鹤膝     crane_knee_form → pass_tightly_guarded（derived L310；wasp_waist_pass 同书已被过峡得法条占用），Δ5→+2/0.7
 * DX_014 过峡迎送     pass_with_escort → guoxia_tight（derived L265），Δ6→+2/0.7
 * DX_019 支龙水环砂抱 branch_dragon_water_stop → water_embrace（produced L80），Δ5→+2/0.7
 * 总条文数 8046 不变。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1529 覆盖第六十五波（催官篇幽灵改挂与撤除）', () => {
  it('DX_013/014/019 改挂精确匹配且 Δ+2/0.7', () => {
    const cases: Array<[string, string]> = [
      ['DX_013', 'pass_tightly_guarded'],
      ['DX_014', 'guoxia_tight'],
      ['DX_019', 'water_embrace'],
    ];
    for (const [id, feat] of cases) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p).toBeDefined();
      expect(p.rule!.condition.features).toEqual([feat]);
      expect(p.rule!.effect.scoreDelta).toBe(2);
      expect(p.rule!.effect.confidence).toBe(0.7);
    }
  });

  it('DX_008/009 rule 撤除、条文保留', () => {
    for (const id of ['DX_008', 'DX_009']) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p).toBeDefined();
      expect(p.rule).toBeUndefined();
    }
    expect(getAllPassages().find((x) => x.id === 'DX_008')!.text).toContain('穿心出');
    expect(getAllPassages().find((x) => x.id === 'DX_009')!.text).toContain('直龙');
  });

  it('本波幽灵 token 不回潮（DX_/SX_ 内）', () => {
    const gone = ['center_vein_piercing', 'dragon_straight_no_turn', 'crane_knee_form', 'pass_with_escort', 'branch_dragon_water_stop'];
    for (const p of getAllPassages()) {
      if (!(p.id.startsWith('DX_') || p.id.startsWith('SX_')) || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      const feats = p.rule.condition.features as string[];
      for (const g of gone) expect(feats).not.toContain(g);
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
