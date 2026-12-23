/**
 * B1550 永久锁：幽灵撤除波五——撼龙经 HLJ 幽灵 rule 撤除 5 条。
 *
 * 双源核对（引擎+组件零产出）后撤除 rule、保留条文：
 * - HLJ_002（multiple_branches 龙分四脉）
 * - HLJ_003（major_water_course_parallel 大江并流）
 * - HLJ_006（spirit_quality_combined 精气合聚）
 * - HLJ_015（star_body_deformed 星体残缺）
 * - HLJ_025（salary_flanked_by_auspicious 禄存带吉）
 * b1372 plan 无此 5 条免演化；b1536 withRule 快照演化 52→47（头注释登记）；b1520 快照兼容递减（771→766）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

const REMOVED = ['HLJ_002', 'HLJ_003', 'HLJ_006', 'HLJ_015', 'HLJ_025'];
const GHOST_TOKENS = ['multiple_branches', 'major_water_course_parallel', 'spirit_quality_combined', 'star_body_deformed', 'salary_flanked_by_auspicious'];

describe('B1550 幽灵撤除波五（撼龙经 5 条）', () => {
  it('撤除条目：条文保留、rule 已删', () => {
    for (const id of REMOVED) {
      const p = getAllPassages().find((x) => x.id === id);
      expect(p, id).toBeDefined();
      expect(p!.text.length, id).toBeGreaterThan(0);
      expect(p!.rule, `${id} rule 应已撤除`).toBeUndefined();
    }
  });

  it('幽灵 token 不再被任何 HLJ rule 引用（不回流）', () => {
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('HLJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      for (const t of GHOST_TOKENS) {
        expect(p.rule.condition.features, `${p.id} 不应引用幽灵 token ${t}`).not.toContain(t);
      }
    }
  });

  it('HLJ 全前缀红线维持（|Δ|≤4 且 c≤0.75）', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('HLJ_') || !p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(47);
  });

  it('撼龙经在册条文不缩水且全库总数不缩水', () => {
    const all = getAllPassages();
    expect(all.filter((p) => p.id.startsWith('HLJ_')).length).toBeGreaterThanOrEqual(50);
    expect(all.length).toBeGreaterThanOrEqual(8046);
  });
});
