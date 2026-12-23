/**
 * B4090 — 门店布局：**推定输入必须自曝**（B4075/B4080/B4082 同族）
 *
 * 现场：`input.businessType ?? '零售'` 决定**招牌五行配色 / 门面材质 / 单双开**，
 * 而这些都是**用户会照着去装修的可执行建议** —— 缺行业时按"零售"算出的整套配色看着像量身定制。
 *
 * 处置（不改判据）：缺行业仍按零售算（否则缺数据时整块不可用），但透出 `inputProvenance` +
 * `inputProvenanceNote`（通用展开即可见）。
 */
import { describe, it, expect } from 'vitest';
import { designShopLayout } from '../../src/engine/fengshui/yang/shop_layout_engine';

// `designShopLayout` 的 `floorPlan` 是必需入参（无 width 时门面宽走 default 分支）
const base = { sitting: '子', facing: '午', floorPlan: { width: 0, height: 0 } } as any;

describe('B4090 门店输入 provenance', () => {
  it('锁1：全缺 → 三项各自 assumed', () => {
    const d = designShopLayout({ ...base });
    expect(d.inputProvenance).toEqual({
      businessType: 'assumed-零售',
      facadeWidth: 'assumed-500cm',
      year: 'current-year',
    });
  });

  it('锁2：给了经营类型 + 门面宽 + 年份 → 全 input', () => {
    const d = designShopLayout({
      ...base, businessType: '餐饮', year: 2025,
      floorPlan: { width: 800, height: 600 } as any,
    });
    expect(d.inputProvenance).toEqual({ businessType: 'input', facadeWidth: 'input', year: 'input' });
    expect(d.inputProvenanceNote).toBeUndefined();
  });

  it('锁3：缺项时备注逐条说明（可读通道）', () => {
    const d = designShopLayout({ ...base });
    expect(d.inputProvenanceNote).toContain('未填经营类型');
    expect(d.inputProvenanceNote).toContain('按「零售」五行');
    expect(d.inputProvenanceNote).toContain('未填门面尺寸');
    expect(d.inputProvenanceNote).toContain('未填年份');
  });

  it('锁4：只缺一项 → 备注只列那一项', () => {
    const d = designShopLayout({
      ...base, businessType: '餐饮', year: 2025, floorPlan: { width: 800, height: 600 } as any,
    });
    expect(d.inputProvenanceNote).toBeUndefined();
    const d2 = designShopLayout({ ...base, businessType: '餐饮', year: 2025 });
    expect(d2.inputProvenanceNote).toContain('未填门面尺寸');
    expect(d2.inputProvenanceNote).not.toContain('未填经营类型');
  });

  it('锁5（防误伤）：原有产出不受影响（配色/门面/择日仍在）', () => {
    const d = designShopLayout({ ...base });
    expect(d.colorScheme).toBeTruthy();
    expect(d.frontDesign).toBeTruthy();
    expect(Array.isArray(d.openingDates)).toBe(true);
  });
});

describe('B4090b 选址扩展评分不得因缺喜用五行消失', () => {
  it('锁6：不传 favorableElements → siteExtended 仍然产出（此前整块 undefined）', () => {
    const d = designShopLayout({ sitting: '子', facing: '午', floorPlan: { width: 0, height: 0 } } as any);
    expect(d.siteExtended).toBeTruthy();
    // 龙门八局 / 招牌配色 / 空亡 三块至少有一块有结构（不臆断具体数值）
    expect(typeof d.siteExtended).toBe('object');
  });

  it('锁7：传了 favorableElements → 同样产出（防误伤）', () => {
    const d = designShopLayout({
      sitting: '子', facing: '午', floorPlan: { width: 0, height: 0 }, favorableElements: ['水', '木'],
    } as any);
    expect(d.siteExtended).toBeTruthy();
  });
});

describe('B4092 门店子块降级登记', () => {
  it('锁8：正常路径不产生 degradedSections（不多报）', () => {
    const d = designShopLayout({ sitting: '子', facing: '午', floorPlan: { width: 0, height: 0 } } as any);
    expect(d.frontDesign).toBeTruthy();
    expect(d.siteExtended).toBeTruthy();
    expect(d.degradedSections).toBeUndefined();
  });

  it('锁9：两处 catch 都接了登记（源码结构）', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
    expect(src).toContain("markDegraded('门面设计', err);");
    expect(src).toContain("markDegraded('选址扩展评分', err);");
    // catch 里必须紧跟在 warn 之后（不是别处）
    expect(src).toMatch(/console\.warn\('\[ShopLayout\] frontDesign failed:', err\);\s*\n\s*markDegraded\('门面设计', err\);/);
    expect(src).toMatch(/console\.warn\('\[ShopLayout\] siteExtended failed:', err\);\s*\n\s*markDegraded\('选址扩展评分', err\);/);
  });

  it('锁10：reason 截断（防整段堆栈进报告）', async () => {
    const fs = await import('node:fs');
    const src = fs.readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf8');
    expect(src).toContain('.slice(0, 120)');
  });
});
