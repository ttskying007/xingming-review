/** B5509 —— 2D 地图弹窗 `!= null` 放行 NaN → 海拔/距穴/方位/评分 NaN */
import { describe, it, expect } from 'vitest';
import { detailPopupHTML } from '../../src/components/visualizations/terrain_map/terrain_map_helpers';

describe('B5509 地图弹窗有限性', () => {
  it('① NaN 不进入弹窗（不出 NaNm/NaN°）', () => {
    const h = detailPopupHTML({ name: '测试', type: '山体', elevation: NaN, distToXue: NaN, bearing: NaN, score: NaN, shape: '圆' });
    expect(h).not.toMatch(/NaN/);
    expect(h).not.toContain('海拔');
    expect(h).not.toContain('距穴');
    expect(h).not.toContain('方位');
    expect(h).not.toContain('评分');
    expect(h).toContain('形态：圆');
  });
  it('② 正常数值取整输出，评分整数化', () => {
    const h = detailPopupHTML({ name: '测试', type: '山体', elevation: 142.6, distToXue: 367.2, bearing: 88.8, score: 75.4 });
    expect(h).toContain('海拔：143m');
    expect(h).toContain('距穴：367m');
    expect(h).toContain('方位：89°');
    expect(h).toContain('评分：75分');
  });
});
