/**
 * B444 — 葬法倒杖补遗 rule 接线守门
 *
 * 语义：葬法建议型 rule（scoreDelta 0 不扰动评分），经 KEYWORD_BRIDGES 桥接
 * 高山/平地特征触发；二十四砂/疑龙十问诚实不设 rule。
 */
import { describe, it, expect } from 'vitest';
import { zangfaDaozhangSupplementPassages } from '../../src/engine/fengshui/passages/zangfa_daozhang_supplement';
import { executePassageRules, evaluateCondition, type PassageRuleContext } from '../../src/engine/fengshui/passage_rule_engine';
import { expandFeatureContext } from '../../src/engine/fengshui/feature_registry';

const SUPP = zangfaDaozhangSupplementPassages;

function ctxOf(terrain: string[], scores?: Partial<PassageRuleContext['scores']>): PassageRuleContext {
  return { type: 'yin', terrainFeatures: terrain, scores: { dragon: 70, sand: 70, water: 70, xue: 70, facing: 70, ...scores } } as PassageRuleContext;
}

describe('B444 葬法倒杖补遗 rule 接线', () => {
  it('rule 结构：恰 22 条带 rule（B444 时 18 条 d=0 建议组 + B1491-B1493 补接 4 条 feature_match），d=0 组红线保持，新增组 |Δ|≤4', () => {
    const ruled = SUPP.filter(p => p.rule);
    expect(ruled.length).toBe(22); // B1555 演化：B1491/B1492/B1493 波为 ZFDZS_019/027/031/032 接入派生 token 正向 rule
    const advice = ruled.filter(p => p.rule!.effect.scoreDelta === 0);
    expect(advice.length).toBe(18); // 原 d=0 建议组红线不变
    for (const p of advice) {
      expect(p.rule!.dimension).toBe('xue');
      expect(p.rule!.effect.recommendation!.length).toBeGreaterThan(6);
      expect(p.rule!.applicableTo).toContain('yin');
    }
    // B1491-B1493 接通组：feature_match 且钳位红线 |Δ|≤4、c≤0.75
    const wired = ruled.filter(p => p.rule!.effect.scoreDelta !== 0);
    expect(wired.map(p => p.id).sort()).toEqual(['ZFDZS_019', 'ZFDZS_027', 'ZFDZS_031', 'ZFDZS_032'].sort());
    for (const p of wired) {
      expect(Math.abs(p.rule!.effect.scoreDelta)).toBeLessThanOrEqual(4);
      expect(p.rule!.effect.confidence).toBeLessThanOrEqual(0.75);
    }
    // 诚实化：二十四砂余 20 项 + 疑龙十问 10 问无 rule
    expect(SUPP.filter(p => !p.rule && p.chapter!.includes('二十四砂')).length).toBe(20);
    expect(SUPP.filter(p => !p.rule && p.chapter!.includes('疑龙十问')).length).toBe(10);
  });

  it('桥接生效：高山 ctx 触发盖法（keyword_present 经 KEYWORD_BRIDGES，扩展后评估）', () => {
    const gai = SUPP.find(p => p.chapter === '葬法倒杖·十六葬法详论·盖')!;
    expect(evaluateCondition(gai.rule!.condition, expandFeatureContext(ctxOf(['mountain'])))).toBe(true);
    expect(evaluateCondition(gai.rule!.condition, expandFeatureContext(ctxOf(['flat_terrain'])))).toBe(false);
    const zheng = SUPP.find(p => p.chapter === '葬法倒杖·十六葬法详论·正')!;
    expect(evaluateCondition(zheng.rule!.condition, expandFeatureContext(ctxOf(['flat_terrain'])))).toBe(true);
    expect(evaluateCondition(zheng.rule!.condition, expandFeatureContext(ctxOf(['mountain'])))).toBe(false);
  });

  it('端到端：mountain ctx 产出盖/粘/斩/吊等建议证据且评分扰动为 0', () => {
    const ev = executePassageRules(ctxOf(['mountain']));
    const gai = ev.find(e => e.passageId === 'ZFDZS_002');
    expect(gai).toBeTruthy();
    expect(gai!.scoreDelta).toBe(0);
    expect(gai!.reasoning).toContain('盖');
    // 平地八法不得触发
    expect(ev.some(e => e.passageId === 'ZFDZS_010')).toBe(false);
    // 总论 always 恒在场
    expect(ev.some(e => e.passageId === 'ZFDZS_018')).toBe(true);
    // 本批全部建议型证据 Δ=0（不扰动评分）；系统其它条文评分 rule 不在此断言范围
    for (const e of ev.filter(x => x.passageId.startsWith('ZFDZS'))) expect(e.scoreDelta).toBe(0);
  });

  it('端到端：flat_terrain ctx 触发正/求/架/折/挨/并/斜/插 八法', () => {
    const ev = executePassageRules(ctxOf(['flat_terrain']));
    for (const id of ['ZFDZS_010', 'ZFDZS_011', 'ZFDZS_012', 'ZFDZS_013', 'ZFDZS_014', 'ZFDZS_015', 'ZFDZS_016', 'ZFDZS_017']) {
      expect(ev.some(e => e.passageId === id)).toBe(true);
    }
    expect(ev.some(e => e.passageId === 'ZFDZS_002')).toBe(false); // 盖法（高山）不触发
  });
});

  it('B445 修复验证：xue 维度 cap 被填满时建议证据仍保留（0-delta 豁免）', () => {
    // 富地形场景：派生证据多、评分条文可能填满 xue 维度 ±20 上限——
    // B445 前 0-delta 建议证据排尾部被 break 饿死；修复后应始终在场
    const ev = executePassageRules(ctxOf(['mountain', 'dragon_alive', 'water_embrace', 'left_right_embrace']));
    const z = ev.filter(e => e.passageId.startsWith('ZFDZS'));
    // 高山八法（ZFDZS_002-009）+ 总纲 _001 + 总论 _018 恒在
    for (const id of ['ZFDZS_001', 'ZFDZS_002', 'ZFDZS_005', 'ZFDZS_009', 'ZFDZS_018']) {
      expect(z.some(e => e.passageId === id)).toBe(true);
    }
    // 平地八法仍不触发
    expect(z.some(e => e.passageId === 'ZFDZS_010')).toBe(false);
    // 评分行为零变化：本批证据仍全 0
    for (const e of z) expect(e.scoreDelta).toBe(0);
  });
