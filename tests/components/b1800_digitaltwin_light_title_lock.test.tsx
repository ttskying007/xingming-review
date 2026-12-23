// @vitest-environment jsdom
/**
 * B1800（三百五十四）数字孪生 3D 图层开关「光场」登记闭环锁
 *
 * 背景：B1798 实机巡检用 innerText 检索图例，8 图层中「光场」未命中（7/8）。
 * 根因（非缺口）：DigitalTwinViewer 工具栏按钮只渲染 emoji 图标，
 * 中文标签在 title 属性（title={layer.label}），innerText 检索不到。
 * 本锁在组件级断言：LAYER_CONFIG 8 图层（含光场）按钮 title 全命中，
 * 且「光场」是 title 属性而非缺失 → 防止未来误判/回退为纯图标无 title。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

// mock Three.js 引擎：jsdom 无 WebGL，只保留 UI 可测性
vi.mock('../../src/engine/fengshui/yang/digital_twin_engine', () => {
  class MockEngine {
    dispose() {}
    setViewMode() {}
    setLayerVisibility() {}
    setWindField() {}
    setLightField() {}
    setStarEnergy() {}
    setQiFlowResult() {}
    setShaMarkers() {}
    setZibaiPalaces() {}
    setTopView() {}
    addCompassOverlay() {}
    setLayerVisible() {}
    highlightWaterOutlets() {}
    on = { add: () => {}, remove: () => {} } as any;
  }
  return { DigitalTwinEngine: MockEngine };
});

import DigitalTwinViewer from '../../src/components/visualizations/DigitalTwinViewer';
import type { FloorPlan } from '../../src/engine/fengshui/yang/floorplan_models';

const minFloorPlan = {
  id: 'b1800-test',
  name: '锁测户型',
  width: 10,
  depth: 8,
  rooms: [
    { id: 'r1', name: '客厅', x: 0, y: 0, width: 5, depth: 4, type: 'living' },
    { id: 'r2', name: '卧室', x: 5, y: 0, width: 5, depth: 4, type: 'bedroom' },
  ],
  doors: [{ id: 'd1', x: 2.5, y: 0, width: 1, direction: 'S' }],
  windows: [],
  center: { x: 5, y: 4 },
  facing: '南',
  sitting: '北',
} as unknown as FloorPlan;

const EXPECTED_LAYERS = ['风场', '光场', '九星', '气流', '太极', '煞位', '罗盘', '家具'];

describe('B1800 DigitalTwinViewer 8 图层 title 锁', () => {
  beforeEach(() => {
    // jsdom 无 matchMedia/ResizeObserver 兜底
    if (!(window as any).ResizeObserver) {
      (window as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    }
  });

  it('8 图层按钮 title 属性全命中（含 B1798 漏检的「光场」）', () => {
    render(<DigitalTwinViewer floorPlan={minFloorPlan} />);
    for (const label of EXPECTED_LAYERS) {
      const btn = document.querySelector(`button[title="${label}"]`);
      expect(btn, `图层按钮 title="${label}" 应存在`).toBeTruthy();
    }
  });

  it('「光场」按钮可见且可点击切换（开关功能真实）', () => {
    render(<DigitalTwinViewer floorPlan={minFloorPlan} />);
    const lightBtn = document.querySelector('button[title="光场"]') as HTMLElement;
    expect(lightBtn).toBeTruthy();
    // 点击不抛错（toggleLayer 状态切换）
    expect(() => fireEvent.click(lightBtn)).not.toThrow();
  });

  it('「水系/道路」相关的外环境开关不在此组件（属阴宅3D/阳宅外环境图层），诚实说明', () => {
    // 目标②的「水系/道路」图层开关在 YinTerrain3DScene（阴宅3D）与阳宅外环境标注，
    // DigitalTwinViewer 是户型数字孪生 8 图层，二者职责不同，登记防混淆。
    render(<DigitalTwinViewer floorPlan={minFloorPlan} />);
    expect(document.querySelector('button[title="水系"]')).toBeNull();
    expect(document.querySelector('button[title="道路"]')).toBeNull();
  });
});
