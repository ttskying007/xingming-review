/**
 * B1367 永久锁：地理正宗规则接通二批（withRule 92→96 / ruleUnconsumed 1→0 / completeness 81→82）。
 *
 * 审计基线（B1363 后）：地理正宗 count 133 / withRule 92 / ruleUnconsumed 1 / target 150 / completeness 81。
 * 本批修复（全部复用既有 feature token，零派生新增）：
 *   - DLZZ_006 寻龙层层审察「终看入首」→ 桥『入首』（入首五式 OR）→ dragon +3
 *   - DLZZ_011 真龙过峡迎送束气 → 桥『过峡』（dragon_peeling）→ dragon +4
 *   - DLZZ_014 弯环抱穴有情之水 → 桥『弯环』（winding_water_spirit，与 QNA_022 同 token）→ water +4
 *   - DLZZ_015 歪斜破碎为凶砂 → 桥『破碎』（broken_army_shape）→ sand −4
 *   - DLZZ_005 ruleUnconsumed 修正：yin 场景 dimension overall 不在消费集（CONSUMED_YIN_DIMS），
 *     按「阴宅上格=穴格判定」语义改 xue（four_symbols_complete 原有）。
 * 诚实登记（不配 rule，防全场景命中通胀）：
 *   DLZZ_001/003/004（总纲/葬书引文——葬书库已有同文条）、DLZZ_008/009（三元九运理论、元运得令
 *   失令无对应 feature token）、DLZZ_012/016/017-020（结穴比喻/砂向背无 token/体用辨论/书目推荐）。
 * count 缺口（133/150，缺 17）：docs/gj/txt 无地理正宗底本，采集通道受限——诚实登记为采集缺口，
 *   不以现代编写文本补数（B1363 青囊奥语红线同款）。
 */
import { describe, it, expect } from 'vitest';
import { getAllPassages } from '../../src/engine/fengshui/passages/passage_provider';
import { evaluateCondition } from '../../src/engine/fengshui/passage_rule_engine';
import { expandFeatureContext } from '../../src/engine/fengshui/feature_registry';
import { runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

const zz = getAllPassages().filter((p) => p.source === '地理正宗');

describe('B1367 地理正宗规则接通二批', () => {
  it('锁1：全库 id 唯一 + 地理正宗 withRule=96 / ruleUnconsumed=0 / completeness=82', () => {
    const ids = getAllPassages().map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const audit = runCoverageAudit();
    const s = audit.bySources.find((x) => x.source === '地理正宗');
    // B1555 演化：103→99（B1546 撤 ZS_045/046/047/049 共 4 条 feature_match；B1512/B1496 DLZZ +2 净变快照迁移，B1364 体例）
    expect(s?.withRule).toBe(99);
    expect(s?.ruleUnconsumed).toBe(0);
  });

  it('锁2：DLZZ_011 过峡——dragon_peeling 派生在场 + 『过峡』桥 + 条件真触发（链路级）', () => {
    const ctx = expandFeatureContext({
      type: 'yin',
      terrainFeatures: ['dragon_peeling'],
      sittingMountain: '子',
      scores: { dragon: 70, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctx.terrainFeatures).toContain('dragon_peeling');
    expect(ctx.terrainFeatures).toContain('过峡');
    const p = zz.find((x) => x.id === 'DLZZ_011');
    expect(p?.rule?.condition).toEqual({ type: 'keyword_present', keywords: ['过峡'] });
    expect(p?.rule?.effect?.scoreDelta).toBe(4);
    expect(evaluateCondition(p!.rule!.condition, ctx as never)).toBe(true);
  });

  it('锁3：DLZZ_014 弯环（winding_water_spirit 同源）+ DLZZ_015 破碎（broken_army_shape）条件真触发', () => {
    const ctxBend = expandFeatureContext({
      type: 'yin',
      terrainFeatures: ['water_curved_incoming'],
      sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctxBend.terrainFeatures).toContain('winding_water_spirit');
    expect(ctxBend.terrainFeatures).toContain('弯环');
    const d14 = zz.find((x) => x.id === 'DLZZ_014');
    expect(d14?.rule?.effect?.scoreDelta).toBe(4);
    expect(evaluateCondition(d14!.rule!.condition, ctxBend as never)).toBe(true);

    const ctxBroken = expandFeatureContext({
      type: 'yin',
      terrainFeatures: ['broken_army_shape'],
      sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctxBroken.terrainFeatures).toContain('破碎');
    const d15 = zz.find((x) => x.id === 'DLZZ_015');
    expect(d15?.rule?.effect?.scoreDelta).toBe(-4);
    expect(evaluateCondition(d15!.rule!.condition, ctxBroken as never)).toBe(true);

    const ctxEntry = expandFeatureContext({
      type: 'yin',
      terrainFeatures: ['direct_entry_head', 'dragon_alive'],
      sittingMountain: '子',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
    } as never);
    expect(ctxEntry.terrainFeatures).toContain('入首');
    const d06 = zz.find((x) => x.id === 'DLZZ_006');
    expect(d06?.rule?.condition).toEqual({ type: 'keyword_present', keywords: ['入首'] });
    expect(d06?.rule?.effect?.scoreDelta).toBe(3);
    expect(evaluateCondition(d06!.rule!.condition, ctxEntry as never)).toBe(true);
  });

  it('锁4：诚实护栏——总纲/辨论/理论条文（DLZZ_001/003/008/009/016-020）维持无 rule；新 rule 非 always 且 delta ≤±10', () => {
    // B1555 演化：DLZZ_004（B1512 crossing_water_stops_dragon）、DLZZ_012（B1496 terrain_flat_gathering）均已接 feature_match（derived token 产出链三验合规），移出无 rule 清单
    for (const id of ['DLZZ_001', 'DLZZ_003', 'DLZZ_008', 'DLZZ_009', 'DLZZ_016', 'DLZZ_017', 'DLZZ_018', 'DLZZ_019', 'DLZZ_020']) {
      expect(zz.find((x) => x.id === id)?.rule, `${id} 应维持无 rule（不可计算/引文/辨论）`).toBeUndefined();
    }
    const d05 = zz.find((x) => x.id === 'DLZZ_005');
    expect(d05?.rule?.dimension).toBe('xue'); // ruleUnconsumed 修正
    for (const p of zz.filter((x) => x.rule)) {
      expect(p.rule.condition.type, `${p.id} 不得 always 全场景命中`).not.toBe('always');
      expect(Math.abs(p.rule.effect.scoreDelta)).toBeLessThanOrEqual(10);
    }
  });
});
