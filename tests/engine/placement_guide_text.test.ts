import { describe, it, expect } from 'vitest';
import { buildPlacementGuideText } from '../../src/components/visualizations/placement_marker_math';

describe('buildPlacementGuideText', () => {
  it('生成"具体怎么摆"完整文案（方位/坐标/高度/朝向/忌/出处/降级/理由）', () => {
    const plan = {
      item: '文昌塔（九层）', purpose: '催文昌', targetPalace: '东南',
      position: { x: 220, y: 140 }, heightCm: 105, facing: '置书桌左侧（青龙位）',
      luban: { name: '本' }, citations: ['room_luck_map:wenchang'],
      taboos: ['忌卫生间相邻', '忌横梁压顶'],
      downgraded: true, reason: '首选位被厕所占用，退居东南侧次选位',
    };
    const text = buildPlacementGuideText(plan);
    expect(text).toContain('东南方');
    expect(text).toContain('离地高度：105cm');
    expect(text).toContain('置书桌左侧（青龙位）');
    expect(text).toContain('忌卫生间相邻');
    expect(text).toContain('出处：room_luck_map:wenchang');
    expect(text).toContain('理由：首选位被厕所占用，退居东南侧次选位');
    expect(text).toContain('⚠ 已降级');
  });

  it('仅必填字段 → 基础 3 行（可选行不渲染）', () => {
    const text = buildPlacementGuideText({
      item: '鱼缸', purpose: '催财', targetPalace: '正南',
      position: { x: 0, y: 0 }, heightCm: 65,
    });
    expect(text).toBe(['【催财】鱼缸', '方位：正南方（0,0）', '离地高度：65cm'].join('\n'));
    expect(text).not.toContain('朝向');
    expect(text).not.toContain('鲁班尺');
    expect(text).not.toContain('忌：');
    expect(text).not.toContain('出处：');
    expect(text).not.toContain('理由');
    expect(text).not.toContain('已降级');
  });
});
