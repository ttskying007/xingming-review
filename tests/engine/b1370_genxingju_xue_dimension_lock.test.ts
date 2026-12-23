/**
 * B1370 永久锁：催官篇 GEN_XINGJU 形局 69 条 dimension 语义修正（overall→xue）。
 *
 * 审计基线（B1369 后全源扫描）：催官篇 ruleUnconsumed=69，全部为 generated/genXingju.ts
 * 形局论条文（feature_match xingju_* token 触发，applicableTo=['yin']）——yin 场景
 * CONSUMED_YIN_DIMS 不含 overall，69 条有 rule 无消费点，形同虚设。
 * 修正：按 B1367 DLZZ_005 裁定先例（「阴宅上格=穴格判定」），形局/穴形语义统一归
 * dimension='xue'（飞凤衔书/游鱼戏水/玉带缠腰等 69 条全部在穴场格局判定面消费）。
 * 同批登记（不修）：阳宅三要 210 条 yang+facing 未消费（CONSUMED_YANG_DIMS 仅 overall，
 * 阳宅向法消费面属后续批次独立裁定）；地理五诀 8 / 葬书 7 / 都天宝照经 4 同型待审。
 *
 * B1545 演化：GEN 全量 Δ/conf 红线钳位（±4/0.75），GEN_XINGJU_001 8→4、GEN_XINGJU_006 9→4。
 * 红线快照断言同步演化；dimension 语义与消费面不变。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { isRuleConsumed, runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const xingju = getAllPassages().filter((p) => p.id.startsWith('GEN_XINGJU_'));

describe('B1370 催官篇形局 69 条消费面修正', () => {
  it('锁1：69 条全部 dimension=xue 且被 yin 场景消费（ruleUnconsumed 清零）', () => {
    expect(xingju.length).toBe(69);
    for (const p of xingju) {
      expect(p.rule, p.id).toBeDefined();
      expect((p.rule as any).dimension, `${p.id} 应为穴格维度`).toBe('xue');
      expect(isRuleConsumed(p), `${p.id} 应被 yin 场景消费`).toBe(true);
    }
    const s = runCoverageAudit().bySources.find((x) => x.source === '催官篇');
    expect(s?.ruleUnconsumed).toBe(0);
    expect(s?.ruleConsumed).toBe(1003); // B1546-B1554 幽灵撤除波 yin 消费面自然递减（B1555 演化登记）
  });

  it('锁2：条件面不变——feature_match xingju_* 触发与 delta 快照保持', () => {
    const p1 = xingju.find((p) => p.id === 'GEN_XINGJU_001')!;
    expect((p1.rule as any).condition).toEqual({ type: 'feature_match', features: ['xingju_飞凤'] });
    expect((p1.rule as any).effect.scoreDelta).toBe(4); // B1545 GEN 钳位 8→4
    const d6 = xingju.find((p) => p.id === 'GEN_XINGJU_006')!;
    expect((d6.rule as any).effect.scoreDelta).toBe(4); // B1545 GEN 钳位 9→4
    // 全库 delta≤±10 红线维持
    for (const p of xingju) expect(Math.abs((p.rule as any).effect.scoreDelta)).toBeLessThanOrEqual(10);
  });
});
