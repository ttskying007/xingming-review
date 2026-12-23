/**
 * B1549 永久锁：幽灵撤除波四——风水中龙穴 FSLX 幽灵 rule 撤除 5 条。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文：
 * - FSLX_007（dragon_vigorous+guarded_by_ranges 龙力健旺护山环抱）
 * - FSLX_009（sand_flying+water_leaving+exposed_xue 砂飞水走穴星暴露）
 * - FSLX_016（river_escort 河流迎送）
 * - FSLX_017（dragon_old_stiff 龙老硬直）
 * - FSLX_019（branch_balanced 枝龙均停）
 * b1372 plan 无此 5 条免演化；b1539 withRule 快照演化 38→33（头注释登记）；b1520 快照兼容递减（776→771）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['FSLX_007', 'FSLX_009', 'FSLX_016', 'FSLX_017', 'FSLX_019'];
const GHOST_TOKENS = ['dragon_vigorous', 'guarded_by_ranges', 'sand_flying', 'water_leaving', 'exposed_xue', 'river_escort', 'dragon_old_stiff', 'branch_balanced'];

describe('B1549 幽灵撤除波四（风水中龙穴 5 条）', () => {
  it('撤除条目：条文保留、rule 已删', () => {
    for (const id of REMOVED) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.text.length, id).toBeGreaterThan(0);
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });

  it('幽灵 token 不再被任何 FSLX rule 引用（不回流）', () => {
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('FSLX_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      for (const t of GHOST_TOKENS) {
        expect(p.rule.condition.features, `${p.id} 不应引用幽灵 token ${t}`).not.toContain(t);
      }
    }
  });

  it('FSLX 全前缀红线维持（|Δ|≤4 且 c≤0.75）', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('FSLX_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(33);
  });

  it('风水中龙穴在册条文不缩水且全库总数不缩水', () => {
    const all = getAllPassages();
    expect(all.filter((p) => p.id.startsWith('FSLX_')).length).toBeGreaterThanOrEqual(35);
    expect(all.length).toBeGreaterThanOrEqual(8046);
  });
});
