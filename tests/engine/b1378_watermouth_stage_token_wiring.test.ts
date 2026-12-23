/**
 * B1378 三合水法四大局十二长生 token 接通锁
 * - genWaterMouth income/mouth 家族（GEN_WATERMOUTH 96 条）此前幽灵死规则
 * - water_method.produceWaterMouthTokens：坐山定局（SANHE_JU 双山五行）+ 来去水 24 山 → 十二长生宫位
 * - 局序 0木/1火/2金/3水（条文序）；宫序 长生0…养11
 * - 诚实差距：hall（聚堂）不产；非 24 山 direction 缺省不产
 */
import { describe, it, expect } from 'vitest';
import { produceWaterMouthTokens } from '../../src/engine/fengshui/yin/water_method';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';

describe('B1378 水口长生 token 接通', () => {
  it('坐山定局：亥山→木局（亥卯未），来水艮（双山丑艮=冠带宫2）→ income_0_2', () => {
    // 木局长生在亥（24山序 壬0…亥23）；来水艮 idx4：diff=(4-23+24)%24=5 → floor(5/2)=2 冠带
    expect(produceWaterMouthTokens('亥', '艮', undefined)).toEqual(['income_0_2']);
  });

  it('去水口：亥山木局去水甲（diff=7 → 临官3）→ mouth_0_3，条文 GEN_WATERMOUTH_010 可触发', () => {
    expect(produceWaterMouthTokens('亥', undefined, '甲')).toEqual(['mouth_0_3']);
    const ev = executePassageRules({ type: 'yin', terrainFeatures: ['mouth_0_3'] } as any);
    expect(ev.find(e => e.passageId === 'GEN_WATERMOUTH_010')).toBeDefined();
  });

  it('火局：丙山→火局（寅午戌，长生寅），来水壬（双山壬子=胎宫9）→ income_1_9', () => {
    expect(produceWaterMouthTokens('丙', '壬', undefined)).toEqual(['income_1_9']);
  });

  it('非 24 山 direction 缺省不产（防误判）', () => {
    expect(produceWaterMouthTokens('亥', '东北', '甲')).toEqual(['mouth_0_3']);
    expect(produceWaterMouthTokens('亥', '东北', undefined)).toEqual([]);
  });

  it('坐山不在 SANHE_JU（无局）或缺失 → 不产', () => {
    expect(produceWaterMouthTokens(undefined, '艮', '甲')).toEqual([]);
    expect(produceWaterMouthTokens('中宫', '艮', '甲')).toEqual([]);
  });

  it('token 直触发 income_0_2 → GEN_WATERMOUTH_008（木局来冠带）', () => {
    const ev = executePassageRules({ type: 'yin', terrainFeatures: ['income_0_2'] } as any);
    const hit = ev.find(e => e.passageId === 'GEN_WATERMOUTH_008');
    expect(hit).toBeDefined();
  });
});
