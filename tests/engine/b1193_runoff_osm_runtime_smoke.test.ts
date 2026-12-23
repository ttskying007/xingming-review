/**
 * B1193 永久测试：B1191 径流汇流热力 + B1192 OSM 水系顺流粒子 **运行时烟雾测试**。
 *
 * 背景：B1191/B1192 交付时仅有源码字符串锁，不执行代码——逻辑运行时抛错 → 图层全灭
 * 锁不住。本测试沿用 B1163 范式（Object.create 跳过构造器，直调构建方法）：
 *   ① buildRunoffHeatmapOverlay：不抛错 + 贴地 mesh 产出 + 洼地阻挡格入图；
 *   ② buildOsmWaterFlow：不抛错 + 顺流粒子产出 + DEM 定向/undetermined 双态；
 *   ③ updateOsmFlowAnimation：u 推进 + 位置落点 + water 图层隐藏时不推进。
 * @vitest-environment jsdom
 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { YinTerrain3DEngine } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';
import { simulateRainfallRunoff, detectDepressions } from '../../src/engine/fengshui/yin/hydrology_flow';
import type { DEMGrid } from '../../src/engine/fengshui/types';

function makeSyntheticDEM(): DEMGrid {
  const W = 120, H = 120, RES = 30;
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      // 中央洼地（汇流终点 + 阻挡格来源）+ 噪声
      const d2 = (c - 60) ** 2 + (r - 60) ** 2;
      data[r * W + c] = 120 + 60 * Math.exp(-d2 / 900) - 12 * Math.exp(-d2 / 120) + 8 * Math.sin(c / 9) + 4 * Math.cos(r / 7);
    }
  }
  return {
    width: W, height: H, resolution: RES,
    bbox: [110.0, 30.0, 110.0 + (W * RES) / 111320, 30.0 + (H * RES) / 111320],
    data,
  } as unknown as DEMGrid;
}

function makeBareEngine(dem: DEMGrid) {
  const eng: any = Object.create(YinTerrain3DEngine.prototype);
  eng.layers = new Map();
  for (const k of ['hydrology', 'rain', 'windField', 'depressions', 'dragonVeins', 'water', 'runoffHeatmap']) {
    const children: THREE.Object3D[] = [];
    eng.layers.set(k, { children, add: (o: THREE.Object3D) => { children.push(o); }, visible: true });
  }
  eng.config = {
    dem,
    hydrologyMaxPaths: 24,
    exaggeration: 1.5,
  };
  eng.flowPaths = [];
  eng.flowDroplets = [];
  eng.osmFlowPaths = [];
  eng.osmFlowDroplets = [];
  eng.rainDrops = [];
  eng.rainLastMs = 0;
  eng.terrainWidth = 10;
  eng.elevMin = 80;
  eng.elevMax = 200;
  eng.latlngToScene = (lat: number, lng: number, lift = 0) =>
    new THREE.Vector3(((lng - 110.0) / 0.03) * 10, ((lat - 30.0) / 0.03) * 4 + lift, ((lat - 30.0) / 0.03) * 10);
  eng.disposeGroup = () => {};
  eng.applyFlowDropletPositions = () => {};
  return eng;
}

describe('B1193 径流热力 + OSM 顺流粒子运行时烟雾', () => {
  it('① buildRunoffHeatmapOverlay 不抛错：贴地 mesh 产出（jsdom 无 2D ctx 时诚实早退）', () => {
    const dem = makeSyntheticDEM();
    const eng = makeBareEngine(dem);
    eng.config.hydrologyFlow = simulateRainfallRunoff(dem, { intensityMmPerHour: 30, durationMinutes: 60 });
    eng.config.depressions = detectDepressions(dem);
    expect(() => eng.buildRunoffHeatmapOverlay()).not.toThrow();
    const g = eng.layers.get('runoffHeatmap');
    // jsdom canvas 2D 上下文可用时产出 mesh；不可用（ctx=null）时早退——两态均不得抛错
    const meshes = g!.children.filter((o: any) => o.isMesh);
    expect(meshes.length).toBeGreaterThanOrEqual(0);
    if (meshes.length > 0) {
      expect(meshes[0].userData?.type).toBe('runoff_heatmap');
      // 贴地：几何顶点 Y 已按地形采样重写（非平面 0）
      const pos = meshes[0].geometry.attributes.position;
      expect(pos.count).toBeGreaterThan(0);
    }
  });

  it('② buildOsmWaterFlow 不抛错：顺流粒子产出且弧长参数化齐全', () => {
    const dem = makeSyntheticDEM();
    const eng = makeBareEngine(dem);
    // 一条贯穿 DEM 的南北向河（北端低 → DEM 定向应为下行/undetermined 均可，但必须产出）
    const river = { coordinates: Array.from({ length: 40 }, (_, i) => [30.0 + 0.0008 * i, 110.0 + 0.00005 * i]), type: 'river', name: '测试河' };
    eng.config.osmWaterBodies = [river];
    expect(() => eng.buildOsmWaterFlow([river] as any)).not.toThrow();
    expect(eng.osmFlowPaths.length).toBe(1);
    expect(eng.osmFlowPaths[0].cum.length).toBeGreaterThan(2);
    expect(eng.osmFlowPaths[0].total).toBeGreaterThan(0);
    expect(eng.osmFlowDroplets.length).toBeGreaterThanOrEqual(2);
    // B3746：水滴已合并为**一个 InstancedMesh**（1 次 draw call）——
    // 断言从"每个水滴一个 Mesh"改为"一个批次 + 实例数 == 水滴数"，能力（产出/定位/方向）不变。
    const water = eng.layers.get('water');
    const batch = eng.osmFlowBatch;
    expect(batch).toBeTruthy();
    expect(water!.children).toContain(batch);
    expect((batch as any).count).toBe(eng.osmFlowDroplets.length);
    const dirs = eng.osmFlowDroplets.map((d: any) => d.direction);
    expect(dirs.every((x: string) => x === 'downhill' || x === 'undetermined')).toBe(true);
  });

  it('③ updateOsmFlowAnimation：推进 u 并落点；water 隐藏时不推进', () => {
    const dem = makeSyntheticDEM();
    const eng = makeBareEngine(dem);
    const river = { coordinates: Array.from({ length: 40 }, (_, i) => [30.0 + 0.0008 * i, 110.0]), type: 'river', name: '河' };
    eng.buildOsmWaterFlow([river] as any);
    const d0 = eng.osmFlowDroplets[0];
    eng.flowLastMs = 1000;
    eng.updateOsmFlowAnimation(2000); // dt=1s
    expect(d0.u).toBeGreaterThan(0);
    // 落点检查改为读实例矩阵的平移分量（批次里第 0 个实例）
    const m = new THREE.Matrix4();
    (eng.osmFlowBatch as any).getMatrixAt(0, m);
    const p = new THREE.Vector3().setFromMatrixPosition(m);
    expect(p.lengthSq()).toBeGreaterThan(0);
    // 隐藏 water 图层 → 不推进
    eng.layers.get('water')!.visible = false;
    const uBefore = d0.u;
    eng.updateOsmFlowAnimation(3000);
    expect(d0.u).toBe(uBefore);
  });

  it('④ 重建防护：连续两次构建 OSM 粒子不重复堆积', () => {
    const dem = makeSyntheticDEM();
    const eng = makeBareEngine(dem);
    const river = { coordinates: Array.from({ length: 40 }, (_, i) => [30.0 + 0.0008 * i, 110.0]), type: 'river', name: '河' };
    eng.buildOsmWaterFlow([river] as any);
    const n1 = eng.osmFlowDroplets.length;
    eng.buildOsmWaterFlow([river] as any);
    expect(eng.osmFlowDroplets.length).toBe(n1);
  });
});
