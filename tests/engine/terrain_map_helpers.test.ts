/**
 * Task 0.1（需求④ 龙脉/水法线恢复显示）单元测试
 *
 * 覆盖：
 *  - drawVeinPolylines 不再 top3 截断：主脉全显 / 支脉全显 / 砂脉由 showSubBranches 控制
 *  - DEFAULT_ZOOM_VISIBILITY 门槛：龙脉/水法 ≤ 初始 zoom 9（默认城市 zoom=9），穴位 ≤ 12
 */

import { describe, it, expect, vi } from 'vitest';
import { VEIN_RENDER_COLORS } from '../../src/engine/fengshui/yin/vein_contract';
import {
  drawVeinPolylines,
  DEFAULT_ZOOM_VISIBILITY,
} from '../../src/components/visualizations/terrain_map/terrain_map_helpers';

// ── Leaflet 轻量 mock（仅覆盖 drawVeinPolylines 使用的 API） ──
function makeMockL() {
  const polylineCalls: { path: unknown; opts: Record<string, unknown> }[] = [];
  const circleCalls: { pos: unknown; opts: Record<string, unknown> }[] = [];
  const markerCalls: { pos: unknown; opts: Record<string, unknown> }[] = [];
  const polyline = vi.fn((path: unknown, opts: Record<string, unknown>) => {
    polylineCalls.push({ path, opts });
    return { addTo: vi.fn(), bindPopup: vi.fn(), bindTooltip: vi.fn() };
  });
  const circleMarker = vi.fn((pos: unknown, opts: Record<string, unknown>) => {
    circleCalls.push({ pos, opts });
    const l = { addTo: vi.fn(), bindPopup: vi.fn() }; l.addTo.mockReturnValue(l); return l;
  });
  const layerGroup = vi.fn(() => { const g = { addTo: vi.fn(), clearLayers: vi.fn() }; g.addTo.mockReturnValue(g); return g; });
  const marker = vi.fn((pos: unknown, opts: Record<string, unknown>) => {
    markerCalls.push({ pos, opts });
    return { addTo: vi.fn() };
  });
  const divIcon = vi.fn((opts: Record<string, unknown>) => ({ ...opts }));
  const L = {
    LineUtil: { simplify: (pts: { x: number; y: number }[]) => pts },
    polyline,
    circleMarker,
    layerGroup,
    marker,
    divIcon,
  };
  return { L, polylineCalls, circleCalls, markerCalls };
}

function makeMap(zoom = 9) {
  return { getZoom: () => zoom, on: vi.fn(), off: vi.fn() };
}

/** 构造测试用龙脉（path 3 点，满足 simplify + limitVeinTurns 下限） */
function vein(level: string, strength: number, name: string) {
  return {
    level,
    strength,
    name,
    path: [[34.26, 108.94], [34.27, 108.95], [34.28, 108.96]] as [number, number][],
  };
}

// 颜色单源（阶段三 4.1-1）：断言色值直接读契约渲染色表
const MAIN_COLOR = VEIN_RENDER_COLORS.main;
const BRANCH_COLOR = VEIN_RENDER_COLORS.branch;
const SAND_COLOR = VEIN_RENDER_COLORS.sand;

describe('drawVeinPolylines 龙脉全量渲染（Task 0.1）', () => {
  it('4 条主脉全部以主脉样式渲染（不 top3 截断）', () => {
    const { L, polylineCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(9), {}, [
      vein('main', 90, '主1'), vein('main', 80, '主2'),
      vein('main', 70, '主3'), vein('main', 60, '主4'),
    ], false);
    const mains = polylineCalls.filter(c => c.opts.color === MAIN_COLOR);
    expect(mains.length).toBe(4);
  });

  it('4 条支脉全部以支脉样式渲染（不 top3 截断）', () => {
    const { L, polylineCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(9), {}, [
      vein('branch', 45, '支1'), vein('branch', 40, '支2'),
      vein('branch', 35, '支3'), vein('branch', 30, '支4'),
    ], false);
    const branches = polylineCalls.filter(c => c.opts.color === BRANCH_COLOR);
    expect(branches.length).toBe(4);
  });

  it('showSubBranches=false 时砂脉不渲染', () => {
    const { L, polylineCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(9), {}, [
      vein('main', 80, '主1'),
      vein('sand', 20, '砂1'), vein('sand', 15, '砂2'),
    ], false);
    const sands = polylineCalls.filter(c => c.opts.color === SAND_COLOR);
    expect(sands.length).toBe(0);
  });

  it('showSubBranches=true 时砂脉全部渲染', () => {
    const { L, polylineCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(9), {}, [
      vein('main', 80, '主1'),
      vein('sand', 20, '砂1'), vein('sand', 15, '砂2'),
    ], true);
    const sands = polylineCalls.filter(c => c.opts.color === SAND_COLOR);
    expect(sands.length).toBe(2);
  });

  it('低 zoom 不创建行龙方向箭头（L.marker 不被调用）', () => {
    const { L } = makeMockL();
    const marker = L.marker as ReturnType<typeof vi.fn>;
    drawVeinPolylines(L, makeMap(9), {}, [vein('main', 90, '主1')], false);
    expect(marker).not.toHaveBeenCalled();
  });
});

describe('DEFAULT_ZOOM_VISIBILITY 门槛（Task 0.1）', () => {
  it('龙脉/水法门槛 ≤ 初始 zoom 9，穴位 ≤ 12', () => {
    expect(DEFAULT_ZOOM_VISIBILITY['龙脉']).toBeLessThanOrEqual(9);
    expect(DEFAULT_ZOOM_VISIBILITY['水法']).toBeLessThanOrEqual(9);
    expect(DEFAULT_ZOOM_VISIBILITY['穴位']).toBeLessThanOrEqual(12);
  });
});

describe('drawVeinPolylines 寻龙主线分支（2D 平面叙事优化）', () => {
  const routePath: [number, number][] = [
    [34.20, 108.90], [34.21, 108.91], [34.22, 108.92], [34.23, 108.93], [34.24, 108.94],
    [34.25, 108.95], [34.26, 108.96], [34.27, 108.97], [34.28, 108.98], [34.29, 108.99],
  ];
  const route = { path: routePath, strength: 88, turnPoints: [{ index: 3, angleDeg: 30 }] };

  it('寻龙模式：先画深色描边底衬 + 再画主脉亮线（对比卫星底图）', () => {
    const { L, polylineCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(12), {}, [vein('main', 88, '主1'), vein('branch', 40, '支1')], false, route as any);
    const outlines = polylineCalls.filter(c => c.opts.color === '#14100a');
    expect(outlines.length).toBe(1);
    expect(outlines[0].opts.weight).toBe(7);
    const mains = polylineCalls.filter(c => c.opts.color === MAIN_COLOR);
    expect(mains.length).toBeGreaterThanOrEqual(1);
  });

  it('寻龙模式：默认不画支脉；showSubBranches=true 时才画支脉（弱化 1px）', () => {
    const { L, polylineCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(12), {}, [vein('main', 88, '主1'), vein('branch', 40, '支1')], false, route as any);
    expect(polylineCalls.filter(c => c.opts.color === BRANCH_COLOR).length).toBe(0);
    drawVeinPolylines(L, makeMap(12), {}, [vein('main', 88, '主1'), vein('branch', 40, '支1')], true, route as any);
    expect(polylineCalls.filter(c => c.opts.color === BRANCH_COLOR).length).toBe(1);
  });

  it('寻龙模式：renderMainVein 关键点标记（太祖端起点 + 穴端终点）', () => {
    const { L, circleCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(12), {}, [], false, route as any);
    const keyPts = circleCalls.filter(c => c.opts.fillColor === '#FFF3E0');
    expect(keyPts.length).toBe(2);
    expect(keyPts[0].pos).toEqual(routePath[0]);
    expect(keyPts[keyPts.length - 1].pos).toEqual(routePath[routePath.length - 1]);
  });

  it('寻龙模式：主脉画线用 Catmull-Rom 平滑点列（点数加密为曲线，非折角直线）', () => {
    const { L, polylineCalls } = makeMockL();
    drawVeinPolylines(L, makeMap(12), {}, [], false, route as any);
    const mainCall = polylineCalls.find(c => c.opts.color === MAIN_COLOR);
    expect(mainCall).toBeTruthy();
    const pts = (mainCall!.path as Array<[number, number]>);
    expect(pts.length).toBeGreaterThan(routePath.length);
    // 首尾点保留（平滑曲线仍经过太祖端与穴端）
    expect(pts[0]).toEqual(routePath[0]);
    expect(pts[pts.length - 1]).toEqual(routePath[routePath.length - 1]);
  });

  it('方向箭头分级密度：低 zoom 1 枚 / 中 zoom 3 枚 / 高 zoom 5 枚，始终显示', () => {
    // 箭头密度用例用无 turnPoints 的 route（转折标注另有 zoom>=14 专用断言，
    // 若共用带 turnPoints fixture，高 zoom marker 数为 5+1，箭头断言语义被稀释）
    const plainRoute = { path: routePath, strength: 88 };
    const low = makeMockL();
    drawVeinPolylines(low.L, makeMap(9), {}, [], false, plainRoute as any);
    expect((low.L.marker as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1);
    const mid = makeMockL();
    drawVeinPolylines(mid.L, makeMap(12), {}, [], false, plainRoute as any);
    expect((mid.L.marker as ReturnType<typeof vi.fn>).mock.calls.length).toBe(3);
    const high = makeMockL();
    drawVeinPolylines(high.L, makeMap(14), {}, [], false, plainRoute as any);
    expect((high.L.marker as ReturnType<typeof vi.fn>).mock.calls.length).toBe(5);
  });

  it('寻龙模式转折角标注：zoom>=14 时 route.turnPoints 触发 dragon-turn-label marker（a25a4d0 第5项正向断言）', () => {
    const high = makeMockL();
    drawVeinPolylines(high.L, makeMap(14), {}, [], false, route as any);
    const calls = (high.L.marker as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.length).toBe(6); // 5 箭头 + 1 转折标注
    const turnLabel = calls.find(c => String((c[1]?.icon as Record<string, unknown> | undefined)?.className ?? '') === 'dragon-turn-label');
    expect(turnLabel).toBeTruthy();
    expect(String((turnLabel![1].icon as Record<string, unknown>).html)).toContain('30°');
    const low = makeMockL();
    drawVeinPolylines(low.L, makeMap(12), {}, [], false, route as any);
    expect((low.L.marker as ReturnType<typeof vi.fn>).mock.calls.length).toBe(3); // zoom<14 无标注
  });
});
