import { describe, it, expect } from 'vitest';
import { adaptAutoFurnitureToItems, KIND_DEFAULTS } from '../../src/components/visualizations/furniture_adapters';
import type { FurnitureType } from '../../src/components/visualizations/IsometricFurniture';

describe('adaptAutoFurnitureToItems', () => {
  it('中心点像素 → FurnitureItem（左上角像素，100px=1m 约定）', () => {
    const items = adaptAutoFurnitureToItems([
      { type: 'sofa', x: 100, y: 100, rotation: 90 },
      { type: 'unknown_thing', x: 50, y: 50 },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0].kind).toBe('sofa');
    expect(items[0].x).toBe(-20);  // 100 - 240/2（sofa 默认宽 240px=2.4m，见 KIND_DEFAULTS）
    expect(items[0].y).toBe(55);   // 100 - 90/2（sofa 默认深 90px=0.9m）
    expect(items[0].label).toBe('沙发');
    expect(items[0].rotation).toBe(90); // 保留朝向（3D 旋转）
    expect(items[1].kind).toBe('counter'); // 未知类型兜底
  });

  it('空数组安全', () => {
    expect(adaptAutoFurnitureToItems([])).toEqual([]);
  });

  it('KIND_DEFAULTS 覆盖全部 25 种 FurnitureType 且尺寸为 100px=1m', () => {
    const types: FurnitureType[] = [
      'sofa', 'coffee_table', 'tv_cabinet', 'dining_table', 'chair',
      'double_bed', 'single_bed', 'desk', 'bookshelf', 'wardrobe',
      'fridge', 'washer', 'stove', 'toilet', 'bathtub',
      'balcony_rail', 'shoe_cabinet', 'entrance_cabinet',
      'cash_register', 'altar', 'god_statue', 'round_table',
      'booth_partition', 'counter', 'display_shelf',
    ];
    const items = adaptAutoFurnitureToItems(types.map((type, i) => ({ type, x: 100 + i, y: 100 + i })));
    expect(items).toHaveLength(types.length);
    for (const item of items) {
      expect(item.kind).toBeDefined();
      expect(item.width).toBeGreaterThan(0);
      expect(item.height).toBeGreaterThan(0);
      expect(item.label).toBeTruthy();
    }
    // 沙发 2.4m × 0.9m → 240×90px
    const sofa = KIND_DEFAULTS.sofa;
    expect(sofa.wPx).toBe(240);
    expect(sofa.hPx).toBe(90);
    // 双人床 1.8m × 2m → 180×200px
    expect(KIND_DEFAULTS.double_bed.wPx).toBe(180);
    expect(KIND_DEFAULTS.double_bed.hPx).toBe(200);
  });
});
