/**
 * B1534 永久锁：覆盖第七十波——地理五诀 DLWJ 存量 Δ/confidence 红线钳位 54 条（62 条 rule 中唯一余量）。
 *
 * 红线（B1518 起）：PassageRule |scoreDelta|≤4 且 confidence≤0.75。
 * 机械钳位：Δ>4→4、Δ<-4→-4、c>0.75→0.75；B1528 已收敛的 ±2/0.7 条目不受影响（锁交叉验证）。
 * 全库扫描（B1534 基线）：GEN 5481/5484 超限（generated 撤后余量）、DLWJ 51、ZS 47、HLJ 41、SX 41、DX 40 等为后续钳位波队列。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';

describe('B1534 覆盖第七十波（地理五诀 Δ/conf 钳位）', () => {
  it('DLWJ 全文件红线：所有 rule |Δ|≤4 且 c≤0.75', () => {
    let withRule = 0;
    for (const p of getAllPassages()) {
      if (!p.id.startsWith('DLWJ_')) continue;
      if (!p.rule || p.rule.condition.type !== 'feature_match') continue;
      withRule++;
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    expect(withRule).toBe(57); // B1552 幽灵撤除波七删 5 条幽灵 rule，62→57
  });

  it('B1528 已收敛条目不受钳位影响（交叉验证）', () => {
    const cases: Array<[string, string[], number]> = [
      ['DLWJ_006', ['dragon_peeling', 'guoxia_tight'], 2],
      ['DLWJ_011', ['wind_exposed', 'road_rush'], -2],
      ['DLWJ_016', ['peeping_sand'], -2],
      ['DLWJ_020', ['reverse_bow_water', 'foot_cutting_water'], -2],
      ['DLWJ_047', ['dragon_undulating'], 2],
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
