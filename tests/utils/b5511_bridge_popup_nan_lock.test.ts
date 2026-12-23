/** B5511 —— 桥梁弹窗 `!= null` 放行 NaN → 距穴 NaNm（label 已修，popup 未修） */
import { describe, it, expect } from 'vitest';
import { bridgePopupHtml, bridgeLabelText } from '../../src/components/visualizations/yin2d_bridge_specs';

describe('B5511 桥梁弹窗', () => {
  it('① NaN 距离不输出「距穴」', () => {
    const h = bridgePopupHtml({ name: '测试桥', distance: NaN });
    expect(h).not.toContain('NaN');
    expect(h).not.toContain('距穴');
  });
  it('② 正常距离取整；label 同口径', () => {
    expect(bridgePopupHtml({ distance: 465.4 })).toContain('距穴: 465m');
    expect(bridgeLabelText({ distance: 465.4 })).toBe('🌉 桥 465m');
    expect(bridgeLabelText({ distance: NaN })).toBe('🌉 桥');
  });
});
