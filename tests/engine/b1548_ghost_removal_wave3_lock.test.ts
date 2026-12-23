/**
 * B1548 永久锁：幽灵撤除波三——峦头指迷 LTZM 幽灵 rule 撤除 5 条。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文：
 * - LTZM_003（star_body_xue_match 星穴相应）
 * - LTZM_008（horizontal_dragon_no_ghost 平洋无鬼）
 * - LTZM_011（water_gate_guardian_stone 水口罗星）
 * - LTZM_014（facing_back_side 背面辨析）
 * - LTZM_015（trunk_dragon_long_range 干龙长远）
 * b1372/b1497/b1500/b1505 plan 无此 5 条免演化；b1542 withRule 快照演化 36→31（头注释登记）；b1520 快照兼容递减（781→776）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['LTZM_003', 'LTZM_008', 'LTZM_011', 'LTZM_014', 'LTZM_015'];
const GHOST_TOKENS = ['star_body_xue_match', 'horizontal_dragon_no_ghost', 'water_gate_guardian_stone', 'facing_back_side', 'trunk_dragon_long_range'];

describe('B1548 幽灵撤除波三（峦头指迷 5 条）', () => {
  it('撤除条目：条文保留、rule 已删', () => {
    for (const id of REMOVED) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.text.length, id).toBeGreaterThan(0);
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });

  it('幽灵 token 不再被任何 rule 引用（不回流）', () => {
    for (const p of getAllPassages()) {
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      for (const t of GHOST_TOKENS) {
        expect(p.rule.condition.features, `${p.id} 不应引用幽灵 token ${t}`).not.toContain(t);
      }
    }
  });

  it('b1542 锚点 LTZM_018 蜂腰峡仍完整（交叉验证）', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_018')!;
    expect(p.rule).toBeDefined();
    expect(p.rule!.dimension).toBe('dragon');
  });

  it('峦头指迷在册条文不缩水且全库总数不缩水', () => {
    const all = getAllPassages();
    expect(all.filter((p) => p.id.startsWith('LTZM_')).length).toBeGreaterThanOrEqual(30);
    expect(all.length).toBeGreaterThanOrEqual(8046);
  });
});
