import { describe, it, expect } from 'vitest';
import { computePlacementGuide } from '../../src/components/visualizations/placement_marker_math';

describe('computePlacementGuide', () => {
  it('朝向文本 → 单位方向向量（北=z-，东=x+，与场景 y-up 约定一致）', () => {
    expect(computePlacementGuide('朝北')).toMatchObject({ arrow: { dx: 0, dz: -1 } });
    expect(computePlacementGuide('朝东')).toMatchObject({ arrow: { dx: 1, dz: 0 } });
    expect(computePlacementGuide('正对来煞方向')).toBeNull(); // 无明确方位 → 不画箭头
  });

  it('复合方位优先匹配（东北→dx1,dz-1，不被单字"东"吞并）', () => {
    expect(computePlacementGuide('朝东北')).toMatchObject({ arrow: { dx: 1, dz: -1 } });
    expect(computePlacementGuide('朝西南')).toMatchObject({ arrow: { dx: -1, dz: 1 } });
    expect(computePlacementGuide('朝东南')).toMatchObject({ arrow: { dx: 1, dz: 1 } });
    expect(computePlacementGuide('朝西北')).toMatchObject({ arrow: { dx: -1, dz: -1 } });
    expect(computePlacementGuide('大门朝东北开')).toMatchObject({ arrow: { dx: 1, dz: -1 } }); // 句中无锚定
  });

  it('facing 缺失 → null（无方位不画箭头）', () => {
    expect(computePlacementGuide(undefined, 120, 0.02)).toBeNull();
  });

  it('离地高度 → 基准线端点（从地面到目标高度，高 1.2m 在 1/50 缩放下 = 0.024 场景单位）', () => {
    const g = computePlacementGuide('朝南', 120, 0.02);
    expect(g.heightLine).toBeCloseTo(120 * 0.02); // 由调用方缩放系数传入
  });

  it('heightCm 为 0/缺省 → 高度线为 0（落地摆件不画线）', () => {
    expect(computePlacementGuide('朝南', 0, 0.02).heightLine).toBe(0);
    expect(computePlacementGuide('朝南', undefined, 0.02).heightLine).toBe(0);
  });
});
