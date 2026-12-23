/**
 * M3-final 卫星要素契约登记 + 桥接测试
 *
 * 覆盖（设计文档 §5.2 卫星要素 token 登记 / 桥接"对账后定"）：
 *  - PRODUCED_TOKENS 台账登记 ndwi_water_present / ndvi_lush / ndvi_barren 三个卫星要素
 *  - expandFeatureContext DERIVE 桥接：ndvi_lush → lush_vegetation（救活草木茂盛死规则）
 *  - 端到端：ndvi_lush 上下文触发 lush_vegetation 条文（ZS_006 草木验穴 / xuexin_fu 佳气随土）
 *  - ndvi_barren 单独存在不产生任何派生（无跨层冲突，返回原上下文）
 *
 * 约束（fengshui_feature_registry.test.ts 已锁）：
 *  - 派生 token 不得与 produced 跨层重复 → ndvi_barren 不桥接已 produced 的 barren_hill
 */
import { describe, it, expect } from 'vitest';
import { PRODUCED_TOKENS, expandFeatureContext } from '../../src/engine/fengshui/feature_registry';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';

describe('M3 卫星要素契约登记', () => {
  it('PRODUCED_TOKENS 登记三个卫星要素 token（ndwi_water_present/ndvi_lush/ndvi_barren）', () => {
    const tokens = new Set(PRODUCED_TOKENS.map(c => c.token));
    expect(tokens.has('ndwi_water_present')).toBe(true);
    expect(tokens.has('ndvi_lush')).toBe(true);
    expect(tokens.has('ndvi_barren')).toBe(true);
  });

  it('卫星要素均为 produced 类型且标注生产者', () => {
    for (const tok of ['ndwi_water_present', 'ndvi_lush', 'ndvi_barren']) {
      const c = PRODUCED_TOKENS.find(x => x.token === tok);
      expect(c).toBeDefined();
      expect(c!.kind).toBe('produced');
      expect(c!.producer.length).toBeGreaterThan(0);
    }
  });
});

describe('M3 卫星桥接（expandFeatureContext）', () => {
  it('ndvi_lush → lush_vegetation（草木茂盛）派生', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['ndvi_lush'] });
    expect(out.terrainFeatures).toContain('lush_vegetation');
  });

  it('无卫星信号时不派生 lush_vegetation', () => {
    const out = expandFeatureContext({ type: 'yin', terrainFeatures: ['mountain'] });
    expect(out.terrainFeatures).not.toContain('lush_vegetation');
  });

  it('ndvi_barren 单独存在不派生任何 token（避免与 produced barren_hill 跨层重复，返回原上下文）', () => {
    const ctx = { type: 'yin' as const, terrainFeatures: ['ndvi_barren'] };
    expect(expandFeatureContext(ctx)).toBe(ctx);
  });
});

describe('M3 卫星端到端：ndvi_lush 救活草木茂盛死规则', () => {
  it('ndvi_lush → ZS_006 草木验穴触发（xue +5，修复前 lush_vegetation 无生产者永不触发）', () => {
    const evidences = executePassageRules({
      type: 'yin',
      scores: { dragon: 60, sand: 60, water: 60, xue: 60, facing: 60 },
      terrainFeatures: ['ndvi_lush'],
    });
    const ev = evidences.find(e => e.passageId === 'ZS_006');
    expect(ev).toBeDefined();
    expect(ev!.dimension).toBe('xue');
    expect(ev!.scoreDelta).toBeGreaterThan(0);
  });
});
