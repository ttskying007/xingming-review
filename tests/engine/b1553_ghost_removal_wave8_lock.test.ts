/**
 * B1553 永久锁：幽灵撤除波八——堪舆述源 KYSY 幽灵 rule 撤除 5 条（KYSY 收尾，full-ghost 清零）。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文（三行块：id 行+rule 行+`},`）：
 * - KYSY_032（dragon_stiff_straight+dragon_isolated 病龙不结）
 * - KYSY_034（rivers_converge 众水交汇）
 * - KYSY_036（fine_bright_soil 土色明润）
 * - KYSY_041（water_reverse_bow 反弓水）
 * - KYSY_042（water_approaching 水逼穴场）
 * b1372 plan 无此 5 条免演化；b1520 快照兼容递减（756→751）。
 * 注：KYSY full-ghost 共 6 条，KYSY_037（sand_sharp_shooting）留待下波，本锁显式登记。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['KYSY_032', 'KYSY_034', 'KYSY_036', 'KYSY_041', 'KYSY_042'];
const GHOST_TOKENS = ['dragon_stiff_straight', 'dragon_isolated', 'rivers_converge', 'fine_bright_soil', 'sand_sharp_shooting', 'water_reverse_bow', 'water_approaching'];

describe('B1553 幽灵撤除波八（堪舆述源 5 条）', () => {
  it('撤除条目：条文保留、rule 已删', () => {
    for (const id of REMOVED) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.text.length, id).toBeGreaterThan(0);
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });

  it('幽灵 token 不再被任何 KYSY rule 引用（KYSY_037 留待下波除外）', () => {
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('KYSY_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      if (p.id === 'KYSY_037') continue; // 已于 B1554 撤除，断言自然通过
      for (const t of GHOST_TOKENS) {
        expect(p.rule.condition.features, `${p.id} 不应引用幽灵 token ${t}`).not.toContain(t);
      }
    }
  });

  it('KYSY full-ghost 清零（B1554 收尾 KYSY_037 后）：剩余 rule 含非幽灵 token', () => {
    const ghosts = new Set(GHOST_TOKENS);
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('KYSY_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(p.rule.condition.features.some((f) => !ghosts.has(f)), `${p.id} 应含非幽灵 token`).toBe(true);
    }
    expect(withRule).toBe(6); // B1554 撤 KYSY_037 后 7→6，full-ghost 清零
  });

  it('堪舆述源在册条文不缩水且全库总数不缩水', () => {
    const all = getAllPassages();
    expect(all.filter((p) => p.id.startsWith('KYSY_')).length).toBeGreaterThanOrEqual(40);
    expect(all.length).toBeGreaterThanOrEqual(8046);
  });
});
