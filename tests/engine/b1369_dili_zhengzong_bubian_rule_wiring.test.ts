/**
 * B1369 永久锁：地理正宗补编（DZJ 徐善继·徐世延 明）规则接通（withRule 0→7）。
 *
 * 审计基线（B1367 后）：补编 24 条全无 rule（21 verified_original + 3 paraphrased）。
 * 本批 +7 rule（全复用既有 feature token）：
 *   DZJ_003 过峡蜂腰鹤膝 →『过峡』桥（dragon_peeling）dragon +4
 *   DZJ_008 天门开地户闭 →『天门』桥（heaven_gate_open && earth_door_closed）water +4
 *   DZJ_009 水口关锁罗城 →『关锁』桥（water_gate_locked）water +5
 *   DZJ_010 九曲来朝 →『九曲』桥（winding_water_spirit）water +4
 *   DZJ_011 四象俱全龙虎案朝 →『四象』桥（four_symbols_complete）sand +4
 *   DZJ_012 砂忌破碎反背 →『破碎』桥（broken_army_shape）sand −4
 *   DZJ_014 窝钳乳突穴形 →『窝钳』桥（nose_forehead_position）xue +3
 * 诚实登记（不配 rule）：DZJ_005/022/024 paraphrased（无真原文红线）；DZJ_004/006/007 九星形体
 *   定义描述；DZJ_013/015 文笔印绶/太极晕五色土无 token；DZJ_016/017 泛化；DZJ_018 花假诀争议；
 *   DZJ_019/020 元运无 token；DZJ_021/023 应验劝善不可计算。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { evaluateCondition } from '../../src/engine/fengshui/passage_rule_engine';
import { expandFeatureContext } from '../../src/engine/fengshui/feature_registry';
import { runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const zz = getAllPassages().filter((p) => p.source === '地理正宗' && p.id.startsWith('DZJ_'));

describe('B1369 地理正宗补编规则接通', () => {
  it('锁1：补编 withRule=8 / paraphrased 3 条维持无 rule（红线）/ 总数快照', () => {
    // B1555 演化：7→8（DZJ_014 后续波接通 keyword_present）；audit 103→99（B1546 撤 ZS 4 条 feature_match + B1512/B1496 DLZZ +2 净变）
    expect(zz.filter((p) => p.rule).length).toBe(8);
    for (const id of ['DZJ_005', 'DZJ_022', 'DZJ_024']) {
      expect(zz.find((x) => x.id === id)?.rule, `${id} paraphrased 红线维持无 rule`).toBeUndefined();
    }
    const audit = runCoverageAudit();
    const s = audit.bySources.find((x) => x.source === '地理正宗');
    expect(s?.withRule).toBe(99);
    expect(s?.ruleUnconsumed).toBe(0);
  });

  it('锁2：DZJ_003 过峡 + DZJ_012 破碎（复用 B1367 桥）条件真触发', () => {
    const ctxP = expandFeatureContext({
      type: 'yin', terrainFeatures: ['dragon_peeling'], sittingMountain: '子',
      scores: { dragon: 70, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    const d03 = zz.find((x) => x.id === 'DZJ_003');
    expect(d03?.rule?.effect?.scoreDelta).toBe(4);
    expect(evaluateCondition(d03!.rule!.condition, ctxP as never)).toBe(true);

    const ctxB = expandFeatureContext({
      type: 'yin', terrainFeatures: ['broken_army_shape'], sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    const d12 = zz.find((x) => x.id === 'DZJ_012');
    expect(d12?.rule?.effect?.scoreDelta).toBe(-4);
    expect(evaluateCondition(d12!.rule!.condition, ctxB as never)).toBe(true);
  });

  it('锁3：DZJ_008 天门（双 token AND）+ DZJ_009 关锁 条件真触发', () => {
    const ctxHalf = expandFeatureContext({
      type: 'yin', terrainFeatures: ['heaven_gate_open'], sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    const d08 = zz.find((x) => x.id === 'DZJ_008');
    expect(evaluateCondition(d08!.rule!.condition, ctxHalf as never)).toBe(false); // 地户闭缺 → 不命中
    const ctxFull = expandFeatureContext({
      type: 'yin', terrainFeatures: ['heaven_gate_open', 'earth_door_closed'], sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctxFull.terrainFeatures).toContain('天门');
    expect(evaluateCondition(d08!.rule!.condition, ctxFull as never)).toBe(true);

    const ctxG = expandFeatureContext({
      type: 'yin', terrainFeatures: ['water_gate_locked'], sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    const d09 = zz.find((x) => x.id === 'DZJ_009');
    expect(d09?.rule?.effect?.scoreDelta).toBe(4); // B1555：B1545 钳位补漏（5/0.8→4/0.75）
    expect(evaluateCondition(d09!.rule!.condition, ctxG as never)).toBe(true);
  });

  it('锁4：DZJ_010 九曲 + DZJ_011 四象 + DZJ_014 窝钳 条件真触发；全部 delta≤±10 非 always', () => {
    const ctxW = expandFeatureContext({
      type: 'yin', terrainFeatures: ['water_curved_incoming'], sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctxW.terrainFeatures).toContain('九曲');
    expect(evaluateCondition(zz.find((x) => x.id === 'DZJ_010')!.rule!.condition, ctxW as never)).toBe(true);

    const ctxS = expandFeatureContext({
      type: 'yin', terrainFeatures: ['four_symbols_complete'], sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctxS.terrainFeatures).toContain('四象');
    expect(evaluateCondition(zz.find((x) => x.id === 'DZJ_011')!.rule!.condition, ctxS as never)).toBe(true);

    const ctxN = expandFeatureContext({
      type: 'yin', terrainFeatures: ['nest_point'], sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctxN.terrainFeatures).toContain('窝钳');
    expect(evaluateCondition(zz.find((x) => x.id === 'DZJ_014')!.rule!.condition, ctxN as never)).toBe(true);

    for (const p of zz.filter((x) => x.rule)) {
      expect(p.rule.condition.type).not.toBe('always');
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(10);
    }
  });
});
