/**
 * B1371 永久锁：阳宅三要 216 条 dimension 消费面修正（facing/sand/water→overall）。
 *
 * 审计基线（B1370 后）：阳宅三要 ruleUnconsumed=216——yang 场景 calculateYangAdjustment
 * 只累加 dimension==='overall' 证据，facing/sand/water 维度证据被求值后总分丢弃。
 * 修正（三组）：
 * ① genDoorRoad 132 + genKaiMen 72（门路论/开门法 feature_match door_壬_road_艮 等）
 * ② yangzhai_sanyao YZSY_004..026 10 条（facing 6 + water 1 + sand 3）
 * ③ sand_method_expanded SX_026/SX_029 2 条（煞气 sand→overall）
 * B1545 演化：GEN 全量 Δ/conf 红线钳位，GEN_DOORROAD_001 7→4（快照断言同步）。
 * 语义依据：阳宅三要门/主/灶门路格局判断=阳宅总分格局（overall 是 yang 唯一真实消费维度）；
 * 无 always 通胀风险——全部 feature_match 特定 token（门路组合互斥，单命中 delta≤10，
 * 多命中被 MAX_DIMENSION_DELTA=±20 裁剪兜底）。
 * 同批登记（不修，后续候选）：地理五诀 8 / 葬书 7 / 都天宝照经 4 / 地理水龙经 2 /
 * 平洋龙法 2 / 阳宅集成 2（全源残量 27 条）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const sanyao = getAllPassages().filter((p) => p.source === '阳宅三要');

describe('B1371 阳宅三要 216 条消费面修正', () => {
  it('锁1：368 条带 rule 全部被 yang 场景消费（ruleUnconsumed=0）', () => {
    expect(sanyao.length).toBe(368);
    const ruled = sanyao.filter((p) => p.rule);
    expect(ruled.length).toBe(368);
    for (const p of ruled) {
      expect(isRuleConsumed(p), `${p.id} 应被场景消费`).toBe(true);
      // 纯 yang 规则必须 overall（yang 唯一消费维度）；含 yin 的规则维度不限（yin 消费集含五维）
      if ((p.rule as any).applicableTo.length === 1 && (p.rule as any).applicableTo[0] === 'yang') {
        expect((p.rule as any).dimension, `${p.id} 纯 yang 应为 overall`).toBe('overall');
      }
    }
    const s = runCoverageAudit().bySources.find((x) => x.source === '阳宅三要') as any;
    expect(s.ruleUnconsumed).toBe(0);
    expect(s.ruleConsumed).toBe(368);
  });

  it('锁2：条件面与 delta 快照——门路组合互斥 token + delta≤±10 红线', () => {
    const d1 = sanyao.find((p) => p.id === 'GEN_DOORROAD_001')!;
    expect((d1.rule as any).condition).toEqual({ type: 'feature_match', features: ['door_壬_road_艮'] });
    expect((d1.rule as any).effect.scoreDelta).toBe(4); // B1545 GEN 钳位 7→4
    const k1 = sanyao.find((p) => p.id === 'GEN_KAIMEN_001')!;
    expect((k1.rule as any).condition).toEqual({ type: 'feature_match', features: ['kaimen_壬_0'] });
    const y22 = sanyao.find((p) => p.id === 'YZSY_022')!;
    expect((y22.rule as any).condition.features).toEqual(['jade_belt_water']);
    // delta 红线维持
    for (const p of sanyao) expect(Math.abs((p.rule as any).effect.scoreDelta)).toBeLessThanOrEqual(10);
  });

  it('锁3：yin 侧 facing 消费面不受波及（抽样 GEN_FACING24 等 yin 规则仍非 overall）', () => {
    const yinFacing = getAllPassages().filter(
      (p) => p.id.startsWith('GEN_FACING24_') && (p.rule as any)?.dimension === 'facing',
    );
    expect(yinFacing.length).toBeGreaterThan(0);
    for (const p of yinFacing) expect(isRuleConsumed(p), `${p.id} yin facing 应仍被消费`).toBe(true);
  });
});
