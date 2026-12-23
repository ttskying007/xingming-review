/**
 * B1546 永久锁：幽灵撤除波一——葬书 ZS 幽灵 rule 撤除 4 条。
 *
 * 幽灵判定（运行时双源核对）：ZS_045/046/047/049 的 feature token
 * （center_accumulation / special_among_many / host_guest_confused / water_passes_without_stopping）
 * 在 src/engine/fengshui/ 与 src/components/ 中零产出（仅 rule 定义自身引用），
 * rule 永不触发、形同虚设。撤除 = 删 rule 保留条文（C 档撤除纪律）。
 *
 * b1520 快照兼容：cur 幽灵计数自然下降 4（约 790→786），快照集合未动。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['ZS_045', 'ZS_046', 'ZS_047', 'ZS_049'];
const GHOST_TOKENS = ['center_accumulation', 'special_among_many', 'host_guest_confused', 'water_passes_without_stopping'];

describe('B1546 幽灵撤除波一（葬书 4 条 rule 撤除）', () => {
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

  it('葬书在册条文不缩水（≥48）', () => {
    const zs = getAllPassages().filter((p) => p.id.startsWith('ZS_'));
    expect(zs.length).toBeGreaterThanOrEqual(48);
  });

  it('全库总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
