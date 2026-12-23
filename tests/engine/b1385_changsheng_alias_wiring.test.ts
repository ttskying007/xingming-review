/**
 * B1385 三合水法十二长生别名 token 接通锁
 * - genChangSheng cs_{局}_{宫位}_in/out（GEN_CHANGSHENG_001-096 96 条十二长生水法）此前幽灵死规则零产出：
 *   token 前缀 cs_ 与 water_method.produceWaterMouthTokens 产出的 income_/mouth_（B1378 接通）不一致。
 * - 数据审计：96 条矩阵自洽（吉宫=长生/冠带/临官/帝旺/养，凶宫=沐浴/衰/病/死/墓/绝/胎；来水吉+6/凶-5，
 *   去水吉宫-4/凶宫+4 反相），无需修正。
 * - 本轮接通：feature_registry.expandFeatureContext 派生别名 income_{j}_{s}→cs_{j}_{s}_in、mouth_{j}_{s}→cs_{j}_{s}_out，
 *   阴宅水法场景（B1378 已触发 income_/mouth_ 的同一管线）自动激活 96 条。
 */
import { describe, it, expect } from 'vitest';
import { produceWaterMouthTokens } from '../../src/engine/fengshui/yin/water_method';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';
import { genChangShengPassages } from '../../src/engine/fengshui/passages/generated/genChangSheng';

describe('B1385 genChangSheng 数据矩阵自洽', () => {
  it('96 条 4 局×12 宫×来去水，吉凶宫位与 delta 全对齐', () => {
    const GOOD = new Set([0, 2, 3, 4, 11]); // 长生/冠带/临官/帝旺/养
    const JU = ['木', '火', '金', '水'];
    expect(genChangShengPassages.length).toBe(96);
    for (const p of genChangShengPassages) {
      const f = (p.rule!.condition as { type: string; features: string[] }).features[0];
      const [, ju, st, io] = f.split('_');
      expect(p.text, `${p.id} 局名`).toContain(`${JU[Number(ju)]}局`);
      const good = GOOD.has(Number(st));
      // B1545 GEN 全量钳位：in 吉 6→4、in 凶 -5→-4；out 反相不变（±4）；头注释登记演化理由
      const want = io === 'in' ? (good ? 4 : -4) : good ? -4 : 4;
      expect(p.rule!.effect.scoreDelta, `${p.id} (${f}) delta`).toBe(want);
    }
  });
});

describe('B1385 cs_ 别名派生接通', () => {
  it('木局（亥山）来水甲（双山甲卯=临官3）→ income_0_3 + 别名 cs_0_3_in → GEN_CHANGSHENG_007 命中', () => {
    const toks = produceWaterMouthTokens('亥', '甲', undefined);
    expect(toks).toEqual(['income_0_3']);
    const ev = executePassageRules({ type: 'yin', terrainFeatures: toks } as any);
    expect(ev.find(e => e.passageId === 'GEN_CHANGSHENG_007')).toBeDefined();
  });

  it('去水别名：mouth_0_3 → cs_0_3_out（临官去水凶）命中对应条文', () => {
    const ev = executePassageRules({ type: 'yin', terrainFeatures: ['mouth_0_3'] } as any);
    expect(ev.find(e => e.passageId === 'GEN_CHANGSHENG_008')).toBeDefined();
  });

  it('阴宅管线端到端：亥山壬来水甲去水 → 至少一条 GEN_CHANGSHENG 命中', () => {
    const toks = produceWaterMouthTokens('亥', '壬', '甲');
    expect(toks.length).toBeGreaterThan(0);
    const ev = executePassageRules({ type: 'yin', terrainFeatures: toks } as any);
    expect(ev.filter(e => e.passageId.startsWith('GEN_CHANGSHENG_')).length).toBeGreaterThan(0);
  });

  it('非 income_/mouth_ token 不派生 cs_ 别名（负对照）', () => {
    const ev = executePassageRules({ type: 'yin', terrainFeatures: ['income_X_Y'] } as any);
    expect(ev.find(e => e.passageId.startsWith('GEN_CHANGSHENG_'))).toBeUndefined();
  });
});
