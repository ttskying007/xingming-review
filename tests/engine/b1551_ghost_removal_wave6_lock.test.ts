/**
 * B1551 永久锁：幽灵撤除波六——砂法 SX 幽灵 rule 撤除 5 条。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文（多行格式：rule 行含收尾 `},`，撤后补 `},` 闭合条目）：
 * - SX_004（back_mountain_drooping 玄武垂头）
 * - SX_006（desk_mountain_proper_height 案山得法）
 * - SX_009（desk_mountain_broken 案山破碎）
 * - SX_014（bowing_sand 拜砂）
 * - SX_022（wrapping_mountains_layers 层层包裹）
 * b1372 plan 无此 5 条免演化；b1537 withRule 快照演化 45→40（头注释登记）；b1520 快照兼容递减（766→761）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['SX_004', 'SX_006', 'SX_009', 'SX_014', 'SX_022'];
const GHOST_TOKENS = ['back_mountain_drooping', 'desk_mountain_proper_height', 'desk_mountain_broken', 'bowing_sand', 'wrapping_mountains_layers'];

describe('B1551 幽灵撤除波六（砂法 5 条）', () => {
  it('撤除条目：条文保留、rule 已删', () => {
    for (const id of REMOVED) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.text.length, id).toBeGreaterThan(0);
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });

  it('幽灵 token 不再被任何 SX rule 引用（不回流）', () => {
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('SX_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      for (const t of GHOST_TOKENS) {
        expect(p.rule.condition.features, `${p.id} 不应引用幽灵 token ${t}`).not.toContain(t);
      }
    }
  });

  it('SX 全前缀红线维持（|Δ|≤4 且 c≤0.75）', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('SX_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(40);
  });

  it('砂法在册条文不缩水且全库总数不缩水', () => {
    const all = getAllPassages();
    expect(all.filter((p) => p.id.startsWith('SX_')).length).toBeGreaterThanOrEqual(45);
    expect(all.length).toBeGreaterThanOrEqual(8046);
  });
});
