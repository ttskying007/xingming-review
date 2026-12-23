/** B5512 —— 水体 tooltip `!= null` 放行 NaN → 距穴 NaNm */
import { describe, it, expect } from 'vitest';
import { waterTooltipText } from '../../src/components/visualizations/yin2d_water_style';

describe('B5512 水体 tooltip', () => {
  it('① NaN 距离不出「距穴」', () => {
    const t = waterTooltipText({ flowType: '来水', distance: NaN });
    expect(t).not.toContain('NaN');
    expect(t).not.toContain('距穴');
  });
  it('② 正常距离取整；推演水仍自曝来源', () => {
    expect(waterTooltipText({ flowType: '去水', distance: 664.6 })).toContain('距穴 665m');
    expect(waterTooltipText({ flowType: '来水', distance: 100, source: 'dem_inferred' })).toContain('DEM 推演（非实测）');
  });
});
