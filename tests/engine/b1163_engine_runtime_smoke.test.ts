/**
 * B1163 永久测试：阴宅 3D 引擎**运行时烟雾测试**（原型实例直调图层构建）。
 *
 * 背景：b1158-b1161 锁均为源码字符串断言，不执行代码——「逻辑运行时抛错 → 图层全灭 →
 * 用户只见一条龙脉直线」这类故障锁不住（本轮探针实证排查路径）。本测试用
 * Object.create(YinTerrain3DEngine.prototype) 跳过 DOM/WebGL 构造器，直调
 * buildHydrologyFlow / buildRainCurtain / buildWindField / buildVeinWaterCompanions：
 * 断言①不抛错 ②粒子/雨滴/流线真实产出 ③伴随水线在共享流向场下产出。
 */
import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { YinTerrain3DEngine } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';
import { simulateRainfallRunoff, computeWindExposure } from '../../src/engine/fengshui/yin/hydrology_flow';
import type { DEMGrid } from '../../src/engine/fengshui/types';

function makeSyntheticDEM(): DEMGrid {
  const W = 120, H = 120, RES = 30;
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      data[r * W + c] = 120 + 60 * Math.exp(-((c - 60) ** 2 + (r - 60) ** 2) / 900) + 8 * Math.sin(c / 9) + 4 * Math.cos(r / 7);
    }
  }
  return {
    width: W, height: H, resolution: RES,
    bbox: [110.0, 30.0, 110.0 + (W * RES) / 111320, 30.0 + (H * RES) / 111320],
    data,
  } as unknown as DEMGrid;
}

/** 构造跳过构造器的引擎实例（字段手工补齐 = 构造器字段初始化器的子集） */
function makeBareEngine(dem: DEMGrid) {
  const eng: any = Object.create(YinTerrain3DEngine.prototype);
  eng.layers = new Map();
  for (const k of ['hydrology', 'rain', 'windField', 'depressions', 'dragonVeins']) {
    const children: THREE.Object3D[] = [];
    eng.layers.set(k, { children, add: (o: THREE.Object3D) => { children.push(o); }, visible: true });
  }
  eng.config = {
    dem,
    dragonVeins: [
      { level: 'main', path: Array.from({ length: 40 }, (_, i) => [30.0 + 0.003 * i, 110.0 + 0.0035 * i + 0.0002 * Math.sin(i / 4)]), strength: 0.8 },
      { level: 'branch', path: Array.from({ length: 24 }, (_, i) => [30.0 + 0.002 * i, 110.0 + 0.0058 - 0.002 * i]), strength: 0.5 },
    ],
    hydrologyMaxPaths: 24,
    exaggeration: 1.5,
  };
  eng.flowPaths = [];
  eng.flowDroplets = [];
  eng.rainDrops = [];
  eng.rainLastMs = 0;
  eng.terrainWidth = 10;
  eng.elevMin = 100;
  eng.elevMax = 200;
  eng.latlngToScene = (lat: number, lng: number, lift = 0) =>
    new THREE.Vector3(((lng - 110.0) / 0.03) * 10, ((lat - 30.0) / 0.03) * 4 + lift, ((lat - 30.0) / 0.03) * 10);
  eng.makeTextSprite = (text: string) => {
    const sp = new THREE.Sprite();
    (sp.userData as any) = { text };
    return sp;
  };
  eng.disposeGroup = () => {};
  eng.disposeRainResources = () => {};
  // B3779：风场粒子改成 InstancedMesh（`mesh` 为 null + `batch/index`）——
  // 这个 stub 是"最短路径"版位置更新，必须同样支持两种成员，否则会把产品代码的
  // 正确行为误判成"抛错"（实测就是这么红的）
  eng.applyFlowDropletPositions = () => {
    const m4 = new THREE.Matrix4();
    for (const d of eng.flowDroplets) {
      const p = eng.flowPaths[d.path];
      if (!p) continue;
      if (d.batch && typeof d.index === 'number') {
        m4.makeTranslation(p.points[0].x, p.points[0].y, p.points[0].z);
        d.batch.setMatrixAt(d.index, m4);
      } else {
        d.mesh?.position.copy(p.points[0]);
      }
    }
  };
  return eng;
}

describe('B1163 引擎图层构建运行时烟雾测试', () => {
  it('① buildHydrologyFlow 全链路不抛错：水带/水滴/雨幕/伴随水线真实产出', () => {
    const dem = makeSyntheticDEM();
    const eng = makeBareEngine(dem);
    eng.config.hydrologyFlow = simulateRainfallRunoff(dem, { intensityMmPerHour: 30, durationMinutes: 60 });
    expect(() => eng.buildHydrologyFlow()).not.toThrow();
    expect(eng.flowPaths.length).toBeGreaterThan(0);      // 主径流/伴随水线路径
    expect(eng.flowDroplets.length).toBeGreaterThan(0);   // 行进水滴
    expect(eng.rainDrops.length).toBeGreaterThan(60);     // 雨幕（中雨 30mm/h ⇒ 60+340*0.2 ≈ 128）
    const hy = eng.layers.get('hydrology');
    expect(hy!.children.length).toBeGreaterThan(0);       // 图层 children（tube/mesh/sprite）
    // B1163：几何为管状（TubeGeometry 有 index 与 color/position），非 1px Line
    const tubes = hy!.children.filter((o: any) => o.geometry?.attributes?.color || o.geometry?.index);
    expect(tubes.length).toBeGreaterThan(0);
  });

  it('② buildWindField 不抛错：流线（管状+逐段染色）/粒子/风口标记产出', () => {
    const dem = makeSyntheticDEM();
    const eng = makeBareEngine(dem);
    eng.config.windField = computeWindExposure(dem, { windDirDeg: 315, windSpeedMs: 4 });
    const t0 = Date.now();
    expect(() => eng.buildWindField()).not.toThrow();
    expect(Date.now() - t0).toBeLessThan(8000);           // 烟雾上限（12 条流线不该冻结）
    const wf = eng.layers.get('windField');
    const windDroplets = eng.flowDroplets.filter((d: any) => d.layer === 'windField');
    expect(windDroplets.length).toBeGreaterThan(0);       // 风场流动粒子
    // B3779：粒子不再"按颗建对象"——全部挂进同一个 InstancedMesh（数量用 count 收口）。
    // 旧断言 `children > droplets` 锁的正是被去掉的行为，改锁新能力：
    const batch = wf!.children.find((o: any) => o.userData?.type === 'wind_particle_batch') as any;
    expect(batch).toBeTruthy();
    expect(batch.count).toBe(windDroplets.length);
    expect(wf!.children.length).toBeLessThan(windDroplets.length);
  });

  it('③ buildVeinWaterCompanions：共享流向场下伴随水线产出且粒子提速', () => {
    const dem = makeSyntheticDEM();
    const eng = makeBareEngine(dem);
    expect(() => eng.buildVeinWaterCompanions()).not.toThrow();
    expect(eng.flowDroplets.some((d: any) => d.mesh.userData?.type === 'vein_water_droplet' || d.speedPerSec === 0.13)).toBe(true);
  });

  it('④ 大网格保护：>25 万格诚实跳过（与 Scene memo 上限同口径）', () => {
    const dem = makeSyntheticDEM();
    (dem as any).width = 600; (dem as any).height = 500; // 30 万格
    const eng = makeBareEngine(dem);
    eng.buildVeinWaterCompanions();
    expect(eng.flowDroplets.length).toBe(0);
  });
});
