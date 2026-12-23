/**
 * B1541 永久锁：覆盖第七十七波——阳宅十要 YZSY 存量 Δ/confidence 红线钳位 32 条（35 条 rule 中余量清零）。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75；机械钳位 Δ>4→4、Δ<-4→-4、c>0.75→0.75。
 * 同文件 GEN_ 前缀（阳宅三要域，b1371 锁 GEN_DOORROAD_001=7 宽松 ≤10）不受本波影响。
 * b1401 YZSY_028 负向语义保持；b1402 YZSY_004 存在性保持（交叉验证）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1541 覆盖第七十七波（阳宅十要 Δ/conf 钳位）', () => {
  it('YZSY 全前缀红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('YZSY_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(35);
  });

  it('b1401/b1402 交叉锚点不受钳位影响', () => {
    const all = getAllPassages();
    const y28 = all.find((x) => x.id === 'YZSY_028')!;
    expect(y28.rule!.effect.scoreDelta).toBeLessThan(0);
    expect(all.find((x) => x.id === 'YZSY_004')).toBeDefined();
  });

  it('b1371 阳宅三要 GEN_DOORROAD_001 宽松区不受影响（交叉验证）', () => {
    const d1 = getAllPassages().find((x) => x.id === 'GEN_DOORROAD_001')!;
    expect(d1.rule!.effect.scoreDelta).toBe(4); // B1545 GEN 钳位 7→4
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
