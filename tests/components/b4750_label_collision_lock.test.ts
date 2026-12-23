/**
 * B4750 —— 标签重叠压制（纯函数）：高优先级保留、相交则隐藏、不相交不动。
 */
import { describe, it, expect } from 'vitest';
import { pickSuppressedLabels } from '../../src/components/visualizations/terrain_map/label_collision';

const box = (left: number, top: number, w = 40, h = 12) => ({ left, top, right: left + w, bottom: top + h });

describe('B4750 标签重叠压制', () => {
  it('① 完全不相交 ⇒ 一个都不隐藏', () => {
    const c = [
      { ...box(0, 0), priority: 10 },
      { ...box(100, 0), priority: 5 },
    ];
    expect(pickSuppressedLabels(c)).toEqual([]);
  });

  it('② 相交 ⇒ 隐藏**低优先级**那个（不是后出现那个）', () => {
    const c = [
      { ...box(0, 0), priority: 5 },    // 低优先级在前
      { ...box(10, 4), priority: 90 },  // 高优先级在后
    ];
    expect(pickSuppressedLabels(c)).toEqual([0]);
  });

  it('③ 三个重叠 ⇒ 只留最高优的一个', () => {
    const c = [
      { ...box(0, 0), priority: 10 },
      { ...box(5, 2), priority: 50 },
      { ...box(9, 3), priority: 30 },
    ];
    expect(pickSuppressedLabels(c)).toEqual([0, 2]);
  });

  it('④ 2px 容差：刚好贴边不算重叠', () => {
    const c = [
      { ...box(0, 0), priority: 10 },
      { ...box(42, 0), priority: 90 },   // 左边界 42 = 前一个 right 40 + 2
    ];
    expect(pickSuppressedLabels(c)).toEqual([]);
  });

  it('⑤ 同优先级按下标稳定（先到先得，结果可复现）', () => {
    const c = [
      { ...box(0, 0), priority: 10 },
      { ...box(5, 0), priority: 10 },
    ];
    expect(pickSuppressedLabels(c)).toEqual([1]);
  });
});
