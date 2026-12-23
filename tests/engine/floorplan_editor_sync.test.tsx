// @vitest-environment jsdom
// T6 smoke：rAF 合并是性能优化，jsdom 无法量化交互性能；
// 本测试仅验证「渲染 + 初始同步正常（无回归）」，rAF 合并行为由代码评审 + 浏览器目检验证。
import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import FloorPlanEditor from '../../src/components/visualizations/FloorPlanEditor.tsx';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models.ts';

vi.mock('react-konva', () => {
  const React = require('react');
  const stub = ({ children }: any) => React.createElement('div', null, children);
  const leaf = () => React.createElement('div');
  return {
    Stage: stub,
    Layer: stub,
    Group: stub,
    Transformer: stub,
    Rect: leaf,
    Line: leaf,
    Circle: leaf,
    Text: leaf,
  };
});

describe('T6 FloorPlanEditor rAF 合并同步（smoke）', () => {
  it('初始有房间时首帧同步一次且无异常', async () => {
    const onChange = vi.fn();
    const plan: FloorPlan = {
      id: 'p1',
      name: '测试',
      orientation: 0,
      dimensions: { width: 100, height: 100 },
      rooms: [{ id: 'r1', name: '客厅', type: 'living', x: 10, y: 10, width: 50, height: 40 }],
      doors: [],
      walls: [],
      windows: [],
      furniture: [],
    };
    render(<FloorPlanEditor initialFloorPlan={plan} onFloorPlanChange={onChange} />);
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledTimes(1);
    });
  });
});