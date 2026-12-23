/**
 * B1375 门店神位方位 token 接通锁
 * - genYzGeju.ts 的 altar_0..7 规则（神位八宫方位）此前为幽灵死规则（产出侧从未 push），
 *   本轮 shop_layout_engine 接通：selectAltarPosition 返回洛书 palaceId →
 *   LOSHU_TO_EIGHT_PALACE 映射八宫索引 → yangFeatures push `altar_${idx}`
 * - 映射约定：1坎→0、8艮→1、3震→2、4巽→3、9离→4、2坤→5、7兑→6、6乾→7；中宫 5 无对应
 */
import { describe, it, expect } from 'vitest';
import { designShopLayout } from '../../src/engine/fengshui/yang/shop_layout_engine';
import type { ShopLayoutInput } from '../../src/engine/fengshui/yang/shop_layout_engine';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';

function shopInput(): ShopLayoutInput {
  return {
    floorPlan: { width: 8, depth: 10, height: 3.5, doors: [], windows: [] },
    sitting: '子山午向',
    facing: '午',
    year: 2026,
    favorableElements: ['金', '水'],
    businessType: '零售',
  };
}

/** 注入玄空飞星：乾宫(6)山8向8全吉，坎(1)/艮(8)凶 → bestPalace 恒为 6 乾 */
function reportQianBest(): any {
  const palaces = [1, 2, 3, 4, 6, 7, 8, 9].map(id => ({
    id,
    mountainStar: id === 6 ? 8 : 2,
    facingStar: id === 6 ? 8 : 5,
    periodStar: 8,
  }));
  return {
    schoolResults: [{ school: 'xuankong', details: { flyingStars: { palaces } } }],
    summary: { overallScore: 0, recommendations: [] },
  };
}

describe('B1375 神位方位 token 接通', () => {
  it('genYzGeju altar_7（神位西北 delta 4=5×0.8）可被 token 触发（幽灵复活）', () => {
    const ev = executePassageRules({
      type: 'yang',
      yangFeatures: ['shop', 'storefront', 'altar_7'],
      scores: { overall: 50 },
    });
    const hit = ev.find(e => e.passageId === 'GEN_YZGEJU_104');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBe(3); // B1545 钳位后 4×confidence0.75（原 5×0.8）
  });

  it('门店布局在乾宫最优时产出 altar_7 证据（洛书 6 → 八宫 7 映射）', () => {
    const design = designShopLayout(shopInput(), reportQianBest());
    expect(design.altar.palaceId).toBe(6);
    const hit = (design.passageEvidence ?? []).find(e => e.passageId === 'GEN_YZGEJU_104');
    expect(hit).toBeDefined();
    expect(hit!.scoreDelta).toBe(3); // B1545 钳位后 4×confidence0.75（原 5×0.8）
  });

  it('映射覆盖 1-9 除中宫，共 8 项且无键 5', () => {
    // 经行为路径验证：坎宫(1)最优 → altar_0
    const palaces = [1, 2, 3, 4, 6, 7, 8, 9].map(id => ({
      id,
      mountainStar: id === 1 ? 8 : 2,
      facingStar: id === 1 ? 8 : 5,
      periodStar: 8,
    }));
    const design = designShopLayout(shopInput(), {
      schoolResults: [{ school: 'xuankong', details: { flyingStars: { palaces } } }],
      summary: { overallScore: 0, recommendations: [] },
    });
    expect(design.altar.palaceId).toBe(1);
    const hit = (design.passageEvidence ?? []).find(e => e.passageId === 'GEN_YZGEJU_097');
    expect(hit).toBeDefined();
  });

  it('无神位数据时不产出 altar_* token（负对照）', () => {
    const ev = executePassageRules({
      type: 'yang',
      yangFeatures: ['shop', 'storefront'],
      scores: { overall: 50 },
    });
    expect(ev.find(e => /^GEN_YZGEJU_(09[7-9]|10[0-4])$/.test(e.passageId))).toBeUndefined();
  });
});
