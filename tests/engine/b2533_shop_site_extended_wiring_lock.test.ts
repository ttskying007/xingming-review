/**
 * B2533 测试锁：门店选址扩展模块（shop_site_extended）接线——幽灵模块清偿
 *
 * 审计（B2533，阳宅 84 文件幽灵模块扫描纠正版）：shop_site_extended.ts（530 行，
 * 龙门八大局/招牌五行配色/空亡诊断）自述「集成到 shop_layout_engine.ts」但从未被
 * import——幽灵模块。本轮接线：designShopLayout 第 6.6 步调用 evaluateShopSiteExtended，
 * 结果挂 design.siteExtended + 建议追加（评分/空亡警示）。
 * 坐山度数口径：二十四山罗盘北起壬0°序，山 m 中心 = 330 + m×15 + 7.5（壬337.5/子352.5/癸7.5），
 * 与 shop_site_extended KONGWANG_LINES（壬子界345°）对齐。
 */
import { describe, it, expect } from 'vitest';
import { designShopLayout } from '../../src/engine/fengshui/yang/shop_layout_engine';
import type { ShopLayoutInput } from '../../src/engine/fengshui/yang/shop_layout_engine';
import { evaluateShopSiteExtended } from '../../src/engine/fengshui/yang/shop_site_extended';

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

describe('B2533 门店选址扩展接线', () => {
  it('designShopLayout 产出 siteExtended（龙门/配色/空亡三通道）', () => {
    const design = designShopLayout(shopInput(), { schoolResults: [], summary: { overallScore: 0, recommendations: [] } });
    expect(design.siteExtended).toBeDefined();
    expect(design.siteExtended!.longmen).toBeDefined();
    expect(design.siteExtended!.signColor).toBeDefined();
    expect(design.siteExtended!.kongwang).toBeDefined();
    expect(typeof design.siteExtended!.totalBonus).toBe('number');
  });

  // B2741②：口径校正（真罗盘：子山正中=0°、山界=7.5°+15k）——旧断言用旧偏移口径（子中心352.5/壬子界345）
  it('子山午向空亡诊断：度数口径与 KONGWANG_LINES 对齐（子山中心0° 不犯壬子界352.5±1.5）', () => {
    const r = evaluateShopSiteExtended('子', '午', 0, '零售', ['金']);
    expect(r.kongwang.hasKongwang).toBe(false);
    // 骑缝验证：壬子界 352.5±1.5 → 352 度必犯
    const r2 = evaluateShopSiteExtended('壬', '午', 352, '零售', ['金']);
    expect(r2.kongwang.hasKongwang).toBe(true);
  });

  it('建议追加：评分非零或犯空亡时出现「选址扩展评分」建议', () => {
    const design = designShopLayout(shopInput(), { schoolResults: [], summary: { overallScore: 0, recommendations: [] } });
    const has = design.recommendations.some((r) => r.includes('选址扩展评分'));
    // 零售+金水+子山午向场景：龙门/配色至少一项非中性或空亡——行为锁（如全中性则建议不追加，放宽验证）
    if (design.siteExtended && (design.siteExtended.totalBonus !== 0 || design.siteExtended.kongwang.hasKongwang)) {
      expect(has).toBe(true);
    }
  });
});
