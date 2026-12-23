/**
 * B1539 永久锁：覆盖第七十五波——风水龙穴 FSLX 存量 Δ/confidence 红线钳位 41 处（38 条 rule 中余量清零，部分 rule 含多个 delta 字段同值钳位）。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75；机械钳位 Δ>4→4、Δ<-4→-4、c>0.75→0.75。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1539 覆盖第七十五波（风水龙穴 Δ/conf 钳位）', () => {
  it('FSLX 全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('FSLX_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(33); // B1549 幽灵撤除波四删 5 条幽灵 rule，38→33
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
