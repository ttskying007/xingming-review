// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { XueRadarCompare } from '../../src/components/visualizations/XueRadarCompare';

describe('XueRadarCompare 五穴五维雷达对比（V6）', () => {
  const items = [
    { label: '窝穴', scores: { dragon: 85, sand: 70, water: 65, xue: 80, facing: 75 }, score: 78 },
    { label: '乳穴', scores: { dragon: 60, sand: 80, water: 50, xue: 70, facing: 55 }, score: 65 },
  ];

  it('渲染 SVG 雷达 + 图例（每穴一项）', () => {
    const { container } = render(<XueRadarCompare items={items} activeIndex={0} />);
    expect(container.querySelector('svg')).toBeTruthy();
    // 每个穴一个多边形
    expect(container.querySelectorAll('svg polygon').length).toBeGreaterThanOrEqual(2 + 4); // 2 数据 + 4 网格环
    // 图例含两穴分数
    const legend = container.textContent ?? '';
    expect(legend).toContain('78分');
    expect(legend).toContain('65分');
  });

  it('空数据返回 null', () => {
    const { container } = render(<XueRadarCompare items={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('五维标签齐全（龙砂水穴向）', () => {
    const { container } = render(<XueRadarCompare items={items} />);
    const text = container.textContent ?? '';
    for (const dim of ['龙', '砂', '水', '穴', '向']) {
      expect(text).toContain(dim);
    }
  });
});
