/**
 * B1552 永久锁：幽灵撤除波七——地理五诀 DLWJ 幽灵 rule 撤除 5 条。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文（多行块格式：id 行 + rule 行 + `},` 收尾）：
 * - DLWJ_002（five_element_harmony 五行相生）
 * - DLWJ_003（compass_reading_valid 罗盘定向）
 * - DLWJ_013（sand_protection_complete 砂手护卫）
 * - DLWJ_024（mountain_collected_sha_released 收山出煞）
 * - DLWJ_030（floating_boat_terrain 浮舟地形）
 * b1372 plan 无此 5 条免演化；b1534 withRule 快照演化 62→57（头注释登记）；b1520 快照兼容递减（761→756）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['DLWJ_002', 'DLWJ_003', 'DLWJ_013', 'DLWJ_024', 'DLWJ_030'];
const GHOST_TOKENS = ['five_element_harmony', 'compass_reading_valid', 'sand_protection_complete', 'mountain_collected_sha_released', 'floating_boat_terrain'];

describe('B1552 幽灵撤除波七（地理五诀 5 条）', () => {
  it('撤除条目：条文保留、rule 已删', () => {
    for (const id of REMOVED) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.text.length, id).toBeGreaterThan(0);
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });

  it('幽灵 token 不再被任何 DLWJ rule 引用（不回流）', () => {
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('DLWJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      for (const t of GHOST_TOKENS) {
        expect(p.rule.condition.features, `${p.id} 不应引用幽灵 token ${t}`).not.toContain(t);
      }
    }
  });

  it('DLWJ 全前缀红线维持（|Δ|≤4 且 c≤0.75）', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('DLWJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(57);
  });

  it('地理五诀在册条文不缩水且全库总数不缩水', () => {
    const all = getAllPassages();
    expect(all.filter((p) => p.id.startsWith('DLWJ_')).length).toBeGreaterThanOrEqual(45);
    expect(all.length).toBeGreaterThanOrEqual(8046);
  });
});
