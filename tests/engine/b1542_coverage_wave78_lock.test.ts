/**
 * B1542 永久锁：覆盖第七十八波——峦头指迷 LTZM 存量 Δ/confidence 红线钳位 33 处（36 条 rule 中余量清零）。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75；机械钳位 Δ>4→4、Δ<-4→-4、c>0.75→0.75。
 * yin_m1_t13 蜂腰峡锚点 LTZM_018（WASP_IDS）保持存在可消费（交叉验证）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1542 覆盖第七十八波（峦头指迷 Δ/conf 钳位）', () => {
  it('LTZM 全前缀红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('LTZM_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(31); // B1548 幽灵撤除波三删 5 条幽灵 rule，36→31
  });

  it('蜂腰峡锚点 LTZM_018 仍被场景消费（交叉验证）', () => {
    const p = getAllPassages().find((x) => x.id === 'LTZM_018')!;
    expect(p.rule).toBeDefined();
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
