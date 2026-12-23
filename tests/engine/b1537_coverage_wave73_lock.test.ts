/**
 * B1537 永久锁：覆盖第七十三波——砂法 SX 存量 Δ/confidence 红线钳位 41 条（45 条 rule 中余量清零）。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75；机械钳位 Δ>4→4、Δ<-4→-4、c>0.75→0.75。
 * B1521 SX_044（enclosed_feeling +2/0.7）等已收敛条目不受影响；b1371 锁目标为 GEN_DOORROAD_001（阳宅三要域）不在本波范围。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1537 覆盖第七十三波（砂法 Δ/conf 钳位）', () => {
  it('SX 全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('SX_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(40); // B1551 幽灵撤除波六删 5 条幽灵 rule，45→40
  });

  it('B1521 收敛条目不受钳位影响（交叉验证）', () => {
    const p = getAllPassages().find((x) => x.id === 'SX_044')!;
    expect(p.rule!.condition.features).toEqual(['enclosed_feeling']);
    expect(p.rule!.effect.scoreDelta).toBe(2);
    expect(p.rule!.effect.confidence).toBe(0.7);
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
