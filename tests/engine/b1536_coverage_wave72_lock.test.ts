/**
 * B1536 永久锁：覆盖第七十二波——撼龙经 HLJ 存量 Δ/confidence 红线钳位 42 条（52 条 rule 中余量清零）。
 *
 * 红线（B1518 起）：|scoreDelta|≤4 且 confidence≤0.75；机械钳位 Δ>4→4、Δ<-4→-4、c>0.75→0.75。
 * B1527 已收敛 5 条（+2/0.7）与 b1527 锁断言不受影响（交叉验证）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1536 覆盖第七十二波（撼龙经 Δ/conf 钳位）', () => {
  it('HLJ 全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('HLJ_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(47); // B1550 幽灵撤除波五删 5 条幽灵 rule，52→47
  });

  it('B1527 收敛条目不受钳位影响（交叉验证）', () => {
    const cases: Array<[string, string[], number]> = [
      ['HLJ_004', ['crossing_water_stops_dragon'], 2],
      ['HLJ_031', ['tight_enclosure'], 2],
      ['HLJ_033', ['guoxia_tight'], 2],
      ['HLJ_038', ['guarded_water_mouth'], 2],
      ['HLJ_044', ['mingtang_present'], 2],
    ];
    for (const [id, feats, delta] of cases) {
      const p = getAllPassages().find((x) => x.id === id)!;
      expect(p.rule!.condition.features).toEqual(feats);
      expect(p.rule!.effect.scoreDelta).toBe(delta);
    }
  });

  it('条文总数不缩水', () => {
    expect(getAllPassages().length).toBeGreaterThanOrEqual(8046);
  });
});
