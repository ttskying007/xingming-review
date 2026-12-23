/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3297/B3298 锁：范围模式可操作化 + 风场可视化重构
 *
 * 用户 2026-10-19 反馈：
 *  ①「评估模式/范围模式没有具体如何操作；范围模式如何选定范围，走了默认范围？如何界定？支持不支持区域选定」
 *  ②「寻龙视图模式中的风场标识十分混乱、杂乱、没有方向感、没有粒子感」
 *
 * B3297：范围圆可视化（琥珀实线=严格 / 天蓝虚线=范围优先）+ 三处操作引导文案
 *   （范围界定规则、改范围/改圆心方式、Shift+拖拽自定义矩形、评估模式四步操作）。
 * B3298：风场重构——流线 24→10（只留主干）、风口补种 6→3、管径 0.0045→0.0022、opacity 0.85→0.55；
 *   箭头锥体 0.05×0.3→0.045×0.55、行程 2.2→3.0、速度 0.55→0.72、加尾迹缩放、opacity 0.7→0.9；
 *   粒子 0.006→0.011、速度 0.16→0.26、密度 5→3.5。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(__dirname, '../../', p), 'utf-8');

describe('B3297 范围模式可操作化', () => {
  it('锁1：范围圆可视化——TerrainMap 绘制图层（严格实线/优先虚线）', () => {
    const tm = read('src/components/visualizations/TerrainMap.tsx');
    // B4697：绘制体在 B4687 抽成函数（注释搬进 doc）⇒ 锁能力：函数存在 + strict/prefer 两种样式 + 两路共用
    expect(tm).toContain('function drawSearchRangeLayer(');
    expect(tm).toContain("searchRangeCircle.mode === 'prefer' ? '#38bdf8' : '#f59e0b'");
    expect((tm.match(/drawSearchRangeLayer\(L, getGroup, searchRangeCircle\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(tm).toContain("getGroup('寻穴范围')");
    expect(tm).toContain("searchRangeCircle.mode === 'prefer' ? '#38bdf8' : '#f59e0b'");
    expect(tm).toContain("dashArray: searchRangeCircle.mode === 'prefer' ? '8,6' : undefined");
    expect(tm).toContain('寻穴范围 ${searchRangeCircle.radiusKm * 2}km');
  });

  it('锁2：范围圆数据同源（中心=选点、半径=寻龙范围、模式=searchRangeMode）', () => {
    const panel = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain('B3297：范围圆可视化');
    expect(panel).toContain('centerLat: selectedPoint[0], centerLng: selectedPoint[1], radiusKm: searchRadiusKm, mode: searchRangeMode');
    const mv = read('src/components/panels/yin/YinMapView.tsx');
    expect(mv).toContain('searchRangeCircle={searchRangeCircle}');
    expect(mv).toContain('searchRangeCircle?: { centerLat: number; centerLng: number; radiusKm: number; mode:');
  });

  it('锁3：操作引导文案——范围界定/改范围/改圆心/Shift 框选', () => {
    const tb = read('src/components/panels/yin/YinToolbar.tsx');
    expect(tb).toContain('范围界定：以「当前选点」为圆心');
    expect(tb).toContain('改范围：点上方 5/10/20/40km 按钮');
    expect(tb).toContain('Shift + 拖拽');
    expect(tb).toContain('框选后会以框中心为选点并重算 DEM 范围');
  });

  it('锁4：评估模式四步操作说明（并明示"只标位置不填朝向也可跑"）', () => {
    const tb = read('src/components/panels/yin/YinToolbar.tsx');
    expect(tb).toContain('① 勾选评估模式');
    expect(tb).toContain('既有穴位或坟墓位置');
    expect(tb).toContain('填写该坟/穴的实际朝向');
    expect(tb).toContain('只标位置不填朝向也可跑');
    expect(tb).toContain('同一套');
  });
});

describe('B3298 风场可视化重构', () => {
  it('锁1：流线去杂乱——24→10、管径收细、透明度降低、风口补种 6→3', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(eng).toContain('B3298：24→10');
    expect(eng).toContain('windStreamlineCount ?? 10');
    expect(eng).toContain('B3298：管径收细（0.0045→0.0022）');
    expect(eng).toContain('opacity: 0.55, depthWrite: false }), // B3298：0.85→0.55');
    expect(eng).toContain('B3298：风口补种 6→3');
  });

  it('锁2：方向感——箭头加长、行程拉大、提速、加尾迹', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(eng).toContain('B3298：箭头加长收窄（0.05×0.3 → 0.045×0.55）');
    expect(eng).toContain('new THREE.ConeGeometry(0.045, 0.55, 6)');
    expect(eng).toContain("'float wLoop = 3.0;'");
    expect(eng).toContain("'float wSpd = 0.72 * (1.0 - 0.6 * aXueSlow);'");
    expect(eng).toContain("'float wTail = 1.0 - 0.55 * (wPh / wLoop);'");
    expect(eng).toContain("'transformed.yz *= wTail;'");
  });

  it('锁3：粒子感——球体加大、提速、密度提高', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(eng).toContain('B3298：粒子加大（0.006→0.011）');
    expect(eng).toContain('Math.max(0.11, this.terrainWidth * 0.011)');
    expect(eng).toContain('speedPerSec: 0.26 + 0.10');
    expect(eng).toContain('B3298：粒子密度提高（每 3.5 单位一颗、上限 16）');
  });

  it('锁4：既有契约不回归（风口标记/风止标记/穴周减速保留）', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(eng).toContain('wind_gap_marker');
    expect(eng).toContain('wind_stop_marker');
    expect(eng).toContain('B2717：风箭穴周减速'); // 穴周减速语义保留
    expect(eng).toContain('windArrowCount');
  });
});
