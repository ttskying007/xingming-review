// @vitest-environment jsdom
/**
 * GraphStylePanel 组件测试
 *
 * 覆盖：渲染默认值 / 调整字号持久化到 localStorage /
 *       变更派发样式事件（图表实时刷新）/ 重置恢复默认
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import GraphStylePanel from '../../src/components/common/GraphStylePanel.tsx';
import {
  DEFAULT_GRAPH_STYLE,
  GRAPH_STYLE_STORAGE_KEY,
  GRAPH_STYLE_CHANGE_EVENT,
} from '../../src/engine/graph_style';

describe('GraphStylePanel 渲染与持久化', () => {
  beforeEach(() => localStorage.clear());

  it('渲染面板与默认字号', () => {
    const { getByText, getByLabelText } = render(<GraphStylePanel />);
    expect(getByText('图形样式')).toBeTruthy();
    const slider = getByLabelText('字号') as HTMLInputElement;
    expect(slider.value).toBe(String(DEFAULT_GRAPH_STYLE.fontSize));
  });

  it('调整字号 → localStorage 持久化', () => {
    const { getByLabelText } = render(<GraphStylePanel />);
    fireEvent.change(getByLabelText('字号'), { target: { value: '15' } });
    const raw = localStorage.getItem(GRAPH_STYLE_STORAGE_KEY);
    expect(raw).toBeTruthy();
    const cfg = JSON.parse(raw!);
    expect(cfg.fontSize).toBe(15);
  });

  it('变更 → 派发样式变更事件（图表实时刷新）', () => {
    const spy = vi.fn();
    window.addEventListener(GRAPH_STYLE_CHANGE_EVENT, spy);
    const { getByLabelText } = render(<GraphStylePanel />);
    fireEvent.change(getByLabelText('字号'), { target: { value: '14' } });
    expect(spy).toHaveBeenCalledTimes(1);
    window.removeEventListener(GRAPH_STYLE_CHANGE_EVENT, spy);
  });

  it('调整线宽 → 持久化数值', () => {
    const { getByLabelText } = render(<GraphStylePanel />);
    fireEvent.change(getByLabelText('线宽'), { target: { value: '1.6' } });
    const cfg = JSON.parse(localStorage.getItem(GRAPH_STYLE_STORAGE_KEY)!);
    expect(cfg.lineWidth).toBe(1.6);
  });

  it('重置默认 → 恢复默认字号并持久化', () => {
    localStorage.setItem(
      GRAPH_STYLE_STORAGE_KEY,
      JSON.stringify({ ...DEFAULT_GRAPH_STYLE, fontSize: 16 }),
    );
    const { getByText } = render(<GraphStylePanel />);
    fireEvent.click(getByText('重置默认'));
    const cfg = JSON.parse(localStorage.getItem(GRAPH_STYLE_STORAGE_KEY)!);
    expect(cfg.fontSize).toBe(DEFAULT_GRAPH_STYLE.fontSize);
  });
});
