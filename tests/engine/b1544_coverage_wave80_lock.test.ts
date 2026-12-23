/**
 * B1544 永久锁：覆盖第八十波——雪心赋 XXF（18 条 rule，钳位 15 处：首轮 effect 行格式 11 + 补扫 4）
 * 与催官篇续 CGXC（4 条 rule，原本合规 0 处）存量 Δ/confidence 红线清零。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75。
 * b1494 锚点 XXF_018（water, Δ=3）与 b1464 锚点 CGXC_003（water, Δ>0≤4）保持不变（交叉验证）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed } from '../../src/engine/fengshui/passages/coverage_audit';

describe('B1544 覆盖第八十波（雪心赋+催官篇续 Δ/conf 清零）', () => {
  it('XXF 全前缀红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('XXF_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(18);
  });

  it('CGXC 全前缀红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('CGXC_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(4);
  });

  it('b1494 锚点 XXF_018 water Δ=3 仍被消费（交叉验证）', () => {
    const p = getAllPassages().find((x) => x.id === 'XXF_018')!;
    expect(p.rule!.dimension).toBe('water');
    expect(p.rule!.effect.scoreDelta).toBe(3);
    expect(isRuleConsumed(p)).toBe(true);
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
