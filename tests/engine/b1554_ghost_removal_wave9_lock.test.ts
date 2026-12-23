/**
 * B1554 永久锁：幽灵撤除波九——KYSY_037 收尾 + 平洋龙法 PYL 6 条收尾（KYSY/PYL full-ghost 清零）。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文（PYL 为多行块：id/text/…/rule/`},`）：
 * - KYSY_037（sand_sharp_shooting 尖射砂，B1553 登记留待本波）
 * - PYL_007（elevated_exposed 高岗风散）
 * - PYL_010（micro_elevation 微伏之形）
 * - PYL_011（buildings_as_sand 借建筑为砂）
 * - PYL_016（facing_prosperous_star 乘旺立向）
 * - PYL_017（boundary_straddling 跨界骑缝）
 * - PYL_021（form_and_theory_combined 形理合一）
 * b1372 plan 锚点 PYL_019/012/014/015 未动（免演化）；b1543 withRule 快照演化 19→13（头注释登记）；b1520 快照兼容递减（751→744）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['KYSY_037', 'PYL_007', 'PYL_010', 'PYL_011', 'PYL_016', 'PYL_017', 'PYL_021'];
const GHOST_TOKENS = ['sand_sharp_shooting', 'elevated_exposed', 'micro_elevation', 'buildings_as_sand', 'facing_prosperous_star', 'boundary_straddling', 'form_and_theory_combined'];

describe('B1554 幽灵撤除波九（KYSY_037+PYL 收尾）', () => {
  it('撤除条目：条文保留、rule 已删', () => {
    for (const id of REMOVED) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.text.length, id).toBeGreaterThan(0);
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });

  it('幽灵 token 不再被任何 KYSY/PYL rule 引用（不回流）', () => {
    for (const p of getAllPassages()) {
      const isTarget = p.id.startsWith('KYSY_') || p.id.startsWith('PYL_');
      if (!isTarget || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      for (const t of GHOST_TOKENS) {
        expect(p.rule.condition.features, `${p.id} 不应引用幽灵 token ${t}`).not.toContain(t);
      }
    }
  });

  it('b1372 锚点 PYL_019/012/014/015 未受影响', () => {
    for (const id of ['PYL_019', 'PYL_012', 'PYL_014', 'PYL_015']) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p, id).toBeDefined();
      expect(p.rule, `${id} 应保留 rule`).toBeDefined();
    }
  });

  it('PYL/KYSY 红线维持且在册条文不缩水', () => {
    const all = getAllPassages();
    let pyl = 0;
    for (const p of all) {
      if (!p.id.startsWith('PYL_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      pyl++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(pyl).toBe(13);
    expect(all.filter((p) => p.id.startsWith('PYL_')).length).toBeGreaterThanOrEqual(20);
    expect(all.filter((p) => p.id.startsWith('KYSY_')).length).toBeGreaterThanOrEqual(40);
    expect(all.length).toBeGreaterThanOrEqual(8046);
  });
});
