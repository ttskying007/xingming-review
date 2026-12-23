/**
 * B1538 永久锁：覆盖第七十四波——催官篇 DX 存量 Δ/confidence 红线钳位 40 条（48 条 rule 中余量清零）。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75；机械钳位 Δ>4→4、Δ<-4→-4、c>0.75→0.75。
 * B1529 已收敛 3 条（+2/0.7）与撤除 2 条不受影响（交叉验证）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1538 覆盖第七十四波（催官篇 Δ/conf 钳位）', () => {
  it('DX 全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('DX_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(48);
  });

  it('B1529 收敛与撤除条目不受钳位影响（交叉验证）', () => {
    const cases: Array<[string, string[], number]> = [
      ['DX_013', ['pass_tightly_guarded'], 2],
      ['DX_014', ['guoxia_tight'], 2],
      ['DX_019', ['water_embrace'], 2],
    ];
    for (const [id, feats, delta] of cases) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p.rule!.condition.features).toEqual(feats);
      expect(p.rule!.effect.scoreDelta).toBe(delta);
    }
    for (const id of ['DX_008', 'DX_009']) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p.rule).toBeUndefined();
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
