import { describe, it, expect } from 'vitest';
import { resolveRemedyVisual, getRemedyCatalogStats, REMEDY_VISUAL_CATALOG } from '../../src/engine/fengshui/yang/remedy_visual_catalog';
import { designShopFront } from '../../src/engine/fengshui/yang/shop_front_design';

describe('催动物品视觉目录', () => {
  it('目录 ≥ 30 种', () => {
    expect(REMEDY_VISUAL_CATALOG.length).toBeGreaterThanOrEqual(30);
  });

  it('关键字匹配：貔貅 → pi_xiu 规格', () => {
    const spec = resolveRemedyVisual('铜貔貅摆件');
    expect(spec?.id).toBe('pi_xiu');
  });

  it('关键字匹配：紫水晶洞 优先 水晶洞', () => {
    const spec = resolveRemedyVisual('紫水晶洞');
    expect(spec?.id).toBe('crystal_cave');
  });

  it('关键字匹配：鱼缸 → fish_tank', () => {
    const spec = resolveRemedyVisual('鱼缸（六条金鱼）');
    expect(spec?.id).toBe('fish_tank');
  });

  it('未知物品 → null（回退旧分支）', () => {
    expect(resolveRemedyVisual('神秘法器XYZ')).toBeNull();
  });

  it('每项含 3D 参数完整', () => {
    for (const spec of REMEDY_VISUAL_CATALOG) {
      expect(spec.parts.length).toBeGreaterThan(0);
      expect(spec.defaultHeightCm).toBeGreaterThanOrEqual(0);
      expect(['floor', 'wall', 'ceiling', 'shelf']).toContain(spec.mount);
      expect(spec.rotationAxis).toMatch(/^[xyz]$/);
      expect(spec.scale).toBeGreaterThan(0);
      expect(spec.basis.length).toBeGreaterThan(3);
    }
  });

  it('统计函数可用', () => {
    const s = getRemedyCatalogStats();
    expect(s.total).toBe(REMEDY_VISUAL_CATALOG.length);
    expect(Object.keys(s.mounts)).toContain('floor');
  });
});

describe('门店广告牌 + 大门设计', () => {
  it('餐饮（火行业）午山：门面设计完整', () => {
    const d = designShopFront('午', '餐饮', 600);
    expect(d.signboard.widthCm).toBeGreaterThan(200);
    expect(d.signboard.lubanWidth.name).toBeDefined();
    expect(d.door.material).toBe('钢化玻璃'); // 火行业 → 通透展示
    expect(d.door.leafType).toBe('双开'); // 600cm 门面 → 门宽 330cm ≥ 180
    expect(d.door.thresholdCm).toBeGreaterThan(0);
    expect(d.basis.length).toBeGreaterThan(3);
  });

  it('金融（金行业）酉山：金属门 + 金主色', () => {
    const d = designShopFront('酉', '金融', 400);
    expect(d.door.material).toBe('金属');
    expect(d.signboard.bgColor.wuxing).toBe('金');
    expect(d.signboard.textColor.name).toBeDefined();
  });

  it('窄门面 → 单开门', () => {
    const d = designShopFront('子', '零售', 150);
    expect(d.door.widthCm).toBeLessThan(180);
    expect(d.door.leafType).toBe('单开');
  });

  it('鲁班尺校验：吉尺名称在 财义官本', () => {
    const d = designShopFront('午', '餐饮', 600);
    const good = ['财', '义', '官', '本'];
    // 广告牌宽经鲁班尺校验（可能吉也可能凶，但必须有名）
    expect(good).toContain(d.signboard.lubanWidth.name); // 600*0.9=540 → 540%43.2=24.4 → 官
  });

  it('五行配色：招牌主色=行业五行', () => {
    const d = designShopFront('午', '美容', 500);
    expect(d.signboard.bgColor.wuxing).toBe('木'); // 美容=木
  });

  it('门颜色生门向五行', () => {
    const d = designShopFront('午', '餐饮', 600);
    // 午=火，生火者=木，门色应为木
    expect(d.door.color.wuxing).toBe('木');
  });
});
