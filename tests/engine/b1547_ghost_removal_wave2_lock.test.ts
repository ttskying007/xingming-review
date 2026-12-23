/**
 * B1547 永久锁：幽灵撤除波二——天玉外传/玉尺经/仄白诀 幽灵 rule 撤除 5 条。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文：
 * - TYWZ_008（water_from_prosperity_direction 正生向收旺水）
 * - YCJ_014（sand_ugly_shape 砂形丑恶）/ YCJ_025（water_curving 水曲有情）
 * - ZBJ_016（star_14_combo）/ ZBJ_019（star_25_combo）
 * b1520 快照兼容：cur 幽灵计数自然下降 5（786→781）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['TYWZ_008', 'YCJ_014', 'YCJ_025', 'ZBJ_016', 'ZBJ_019'];
const GHOST_TOKENS = ['water_from_prosperity_direction', 'sand_ugly_shape', 'water_curving', 'star_14_combo', 'star_25_combo'];

describe('B1547 幽灵撤除波二（天玉外传/玉尺经/仄白诀 5 条）', () => {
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

  it('各源在册条文不缩水', () => {
    const all = getAllPassages();
    expect(all.filter((p) => p.id.startsWith('TYWZ_')).length).toBeGreaterThanOrEqual(15);
    expect(all.filter((p) => p.id.startsWith('YCJ_')).length).toBeGreaterThanOrEqual(25);
    expect(all.filter((p) => p.id.startsWith('ZBJ_')).length).toBeGreaterThanOrEqual(20);
  });

  it('全库总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
