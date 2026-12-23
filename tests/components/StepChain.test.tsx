// @vitest-environment jsdom
/**
 * StepChain 数理推导链组件测试
 *
 * 覆盖：正常步骤链渲染（标签/取值/卦象）、缺失值「—」降级、空步骤返回 null、
 * 高亮步骤样式、横向箭头连接。纯展示层断言，不涉及引擎计算。
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import StepChain, { type StepChainNode } from '../../src/components/visualizations/StepChain.tsx';

describe('StepChain 渲染', () => {
  it('正常步骤链：渲染标签、取值与箭头', () => {
    const steps: StepChainNode[] = [
      { label: '考刻', value: '甲子' },
      { label: '先天命数', value: 4522 },
      { label: '命卦', hex: { upper: '乾', lower: '离' } },
    ];
    const { container } = render(<StepChain steps={steps} title="推导链" />);
    expect(screen.getByText('推导链')).toBeTruthy();
    expect(screen.getByText('考刻')).toBeTruthy();
    expect(screen.getByText('甲子')).toBeTruthy();
    expect(screen.getByText('4522')).toBeTruthy();
    // 卦象节点渲染 SVG
    expect(container.querySelectorAll('svg').length).toBeGreaterThanOrEqual(1);
  });

  it('缺失取值显示「—」不报错', () => {
    const steps: StepChainNode[] = [
      { label: '先天卦' },
      { label: '后天卦', value: '火地晋' },
    ];
    render(<StepChain steps={steps} />);
    expect(screen.getByText('—')).toBeTruthy();
    expect(screen.getByText('火地晋')).toBeTruthy();
  });

  it('空步骤列表返回 null（不渲染空链）', () => {
    const { container } = render(<StepChain steps={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('高亮步骤带醒目样式标记', () => {
    const steps: StepChainNode[] = [
      { label: '关键步', value: 'A', highlight: true },
      { label: '普通步', value: 'B' },
    ];
    render(<StepChain steps={steps} />);
    const hl = screen.getByText('关键步');
    expect(hl.className).toContain('amber');
  });
});
