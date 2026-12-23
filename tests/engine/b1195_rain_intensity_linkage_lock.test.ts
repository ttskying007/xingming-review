/**
 * B1195 永久锁：雨强与 B1191 径流热力透明度 / B1192 OSM 顺流粒子速度联动
 *
 * 用户点名能力「下雨时候的水流向」：雨强变化必须可感知地反映在两张水图层上。
 * iNorm = min(1, intensityMmPerHour / 80)，与 B1149 水带宽度、B1131 水滴密度同口径。
 *  - 热力贴图：material.opacity = 0.55 + 0.35·iNorm（小雨淡显不淹没地形，暴雨浓显汇流）；
 *    mesh.userData.rainIntensityMmPerHour 诚实记录渲染用雨强（供拾取面板）。
 *  - OSM 粒子：speedPerSec × (0.7 + 0.6·iNorm)（暴雨顺流更急，小雨缓滞）；
 *    雨强缺省 30（B1025 默认中雨）。
 * 诚实化：简化模型非水文实测，仅为相对感知映射。
 */
import { describe, it, expect } from 'vitest';

const ENGINE = require('fs').readFileSync(
  'src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8',
);

describe('B1195 源码锁（雨强联动）', () => {
  it('① 热力贴图 opacity 随雨强联动（0.55 + 0.35·iNorm，/80 口径）', () => {
    expect(ENGINE).toContain('opacity: 0.55 + 0.35 *');
    expect(ENGINE).toContain('intensityMmPerHour ?? 30) / 80');
  });

  it('② 热力 mesh userData 诚实记录渲染用雨强', () => {
    expect(ENGINE).toContain('rainIntensityMmPerHour:');
  });

  it('③ OSM 粒子速度乘雨强倍率（0.7 + 0.6·iNorm）', () => {
    expect(ENGINE).toContain('const rainScale = 0.7 + 0.6 * rainNorm');
    expect(ENGINE).toContain('speed * 0.15 * rainScale');
  });
});

// ── 运行时冒烟（B1163/B1193 范式：Object.create 跳过构造器直调） ──
// @vitest-environment jsdom
import * as THREE from 'three';
import { YinTerrain3DEngine } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

function makeSyntheticDEM() {
  const W = 120, H = 120, RES = 30;
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      const d2 = (c - 60) ** 2 + (r - 60) ** 2;
      data[r * W + c] = 120 + 60 * Math.exp(-d2 / 900) - 12 * Math.exp(-d2 / 120) + 8 * Math.sin(c / 9) + 4 * Math.cos(r / 7);
    }
  }
  return {
    width: W, height: H, resolution: RES,
    bbox: [110.0, 30.0, 110.0 + (W * RES) / 111320, 30.0 + (H * RES) / 111320],
    data,
  };
}

function makeBareEngine(intensity: number) {
  const eng: any = Object.create(YinTerrain3DEngine.prototype);
  eng.layers = new Map();
  for (const k of ['hydrology', 'rain', 'windField', 'depressions', 'dragonVeins', 'water', 'runoffHeatmap']) {
    const children: THREE.Object3D[] = [];
    eng.layers.set(k, { children, add: (o: THREE.Object3D) => { children.push(o); }, visible: true });
  }
  eng.config = {
    dem: makeSyntheticDEM(),
    hydrologyMaxPaths: 24,
    exaggeration: 1.5,
    hydrologyFlow: { intensityMmPerHour: intensity },
  };
  eng.osmFlowPaths = [];
  eng.osmFlowDroplets = [];
  eng.terrainWidth = 10;
  eng.elevMin = 80;
  eng.elevMax = 200;
  eng.latlngToScene = (lat: number, lng: number, lift = 0) =>
    new THREE.Vector3(((lng - 110.0) / 0.03) * 10, ((lat - 30.0) / 0.03) * 4 + lift, ((lat - 30.0) / 0.03) * 10);
  eng.disposeGroup = () => {};
  return eng;
}

describe('B1195 运行时冒烟（雨强联动）', () => {
  it('④ 热力贴图构建不抛错（jsdom 无 2D ctx 时诚实早退）+ 暴雨/小雨双档均可执行', () => {
    const storm = makeBareEngine(120);
    expect(() => storm.buildRunoffHeatmapOverlay()).not.toThrow();
    const drizzle = makeBareEngine(10);
    expect(() => drizzle.buildRunoffHeatmapOverlay()).not.toThrow();
  });

  it('⑤ OSM 粒子速度随雨强缩放：暴雨 speedPerSec > 小雨（同坡度同线）', () => {
    const mk = (intensity: number) => {
      const eng = makeBareEngine(intensity);
      eng.buildOsmWaterFlow([
        {
          type: 'river',
          name: '测试河',
          coordinates: Array.from({ length: 40 }, (_, i) => [30.0 + 0.0008 * i, 110.0 + 0.00005 * i]),
        },
      ]);
      return eng.osmFlowDroplets as Array<{ speedPerSec: number }>;
    };
    const storm = mk(120);
    const drizzle = mk(10);
    expect(storm.length).toBeGreaterThan(0);
    expect(drizzle.length).toBeGreaterThan(0);
    const sAvg = storm.reduce((a, d) => a + d.speedPerSec, 0) / storm.length;
    const dAvg = drizzle.reduce((a, d) => a + d.speedPerSec, 0) / drizzle.length;
    // 120mm/h → iNorm 1.5→1 → scale 1.3；10mm/h → iNorm 0.125 → scale 0.775
    expect(sAvg).toBeGreaterThan(dAvg * 1.2);
  });
});
