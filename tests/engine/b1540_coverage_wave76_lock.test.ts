/**
 * B1540 永久锁：覆盖第七十六波——都天宝照 DTBZ 存量 Δ/confidence 红线钳位 35 处（34 条 rule 中余量清零）。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75；机械钳位 Δ>4→4、Δ<-4→-4、c>0.75→0.75。
 * b1372 锁仅断言 DTBZ_001/003/025/030 的 dimension 归属，不涉 delta/confidence（交叉兼容）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1540 覆盖第七十六波（都天宝照 Δ/conf 钳位）', () => {
  it('DTBZ 全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('DTBZ_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(34);
  });

  it('b1372 锚点条文维度归属不受钳位影响（交叉验证）', () => {
    const dims: Record<string, string> = { DTBZ_001: 'dragon', DTBZ_003: 'xue', DTBZ_025: 'xue', DTBZ_030: 'xue' };
    for (const [id, dim] of Object.entries(dims)) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p.rule!.dimension).toBe(dim);
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
