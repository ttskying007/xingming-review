import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { designShopLayout, type ShopLayoutInput } from '../../src/engine/fengshui/yang/shop_layout_engine.ts';
import { diagnoseKongwang } from '../../src/engine/fengshui/yang/shop_site_extended.ts';

/**
 * B2767 — 门店空亡精确角度入主链锁（用户反馈批·守则8）
 * 反馈：坐子山 0° 无空亡提示（正确——正中山线不犯空亡）；
 *   朝向输入 187.5° 被整数 spinbutton 拒绝（UI 缺陷）；
 *   代理测试 188° 仍无空亡提示（引擎链结构性丢弃精确角——文字二十四山推山中心度，
 *   恒离交界线 7.5°，空亡诊断 dead code）。
 * 修复：ShopLayoutInput.facingDegree? 精确角入主链（坐山精确角=facingDegree+180）；
 *   UI 朝向角度 input step 1→0.5；空亡诊断在 187.5/188 触发 severe。
 */

function mkInput(facingDegree?: number): ShopLayoutInput {
  return {
    floorPlan: { width: 8, depth: 12, height: 3.5, doors: [], windows: [] },
    sitting: '子', facing: '午', year: 2026, favorableElements: ['水', '木'],
    businessType: '零售', ...(facingDegree !== undefined ? { facingDegree } : {}),
  };
}
const bridge: any = { results: [], summary: { overallScore: 0, recommendations: [] } };

describe('B2767 门店空亡精确角度', () => {
  it('锁1：源码锚——facingDegree 字段+精确角优先逻辑+UI step=0.5', () => {
    const eng = readFileSync(join(__dirname, '../../src/engine/fengshui/yang/shop_layout_engine.ts'), 'utf-8');
    expect(eng).toContain('facingDegree?: number;');
    expect(eng).toContain('(input.facingDegree + 180) % 360');
    const ui = readFileSync(join(__dirname, '../../src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf-8');
    expect(ui).toContain('step={0.5}');
    expect(ui).toContain('facingDegree: storeFacing');
  });

  it('锁2：diagnoseKongwang 边界矩阵——0°/180° 正中山不犯；187.5/188/352.5/7.5/22.5 犯', () => {
    expect(diagnoseKongwang(0, 180, '子').hasKongwang).toBe(false);
    expect(diagnoseKongwang(180, 0, '午').hasKongwang).toBe(false);
    for (const d of [187.5, 188, 352.5, 7.5, 22.5]) {
      const r = diagnoseKongwang(d, (d + 180) % 360, '测');
      expect(r.hasKongwang).toBe(true);
      expect(r.severity).toBe('severe');
    }
  });

  it('锁3：端到端——facingDegree=187.5/188 触发空亡扣 30+建议透出；undefined/180 不触发', () => {
    const hit = designShopLayout(mkInput(187.5), bridge);
    expect(hit.siteExtended?.kongwang.hasKongwang).toBe(true);
    expect(hit.siteExtended?.kongwang.severity).toBe('severe');
    expect(hit.siteExtended?.kongwang.scorePenalty).toBe(-30);
    expect(hit.recommendations.some((r) => r.includes('空亡'))).toBe(true);
    const hit2 = designShopLayout(mkInput(188), bridge);
    expect(hit2.siteExtended?.kongwang.hasKongwang).toBe(true);
    const miss = designShopLayout(mkInput(undefined), bridge);
    expect(miss.siteExtended?.kongwang.hasKongwang).toBe(false);
    const miss2 = designShopLayout(mkInput(180), bridge);
    expect(miss2.siteExtended?.kongwang.hasKongwang).toBe(false);
  });
});
