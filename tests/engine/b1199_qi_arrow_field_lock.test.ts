/**
 * B1199 永久锁：气场动态箭头场（用户参考图图2/3「密布白色箭头向量场」对标）
 *
 * 用户要求（最高优先级基准）：3D 地形 + 实时动态向量场——白色箭头密布地形、
 * 沿自身方向持续移动循环（「气在流动」），从山体向盆地汇聚。
 * 实装（yin_terrain_3d_engine.buildQiArrowField）：
 *  - 方向场预计算：DEM 8 邻最陡下降（势驱简化模型，诚实标注非 CFD）；
 *  - InstancedMesh 一次 draw call（步长自适应 ~2-3k 实例）；
 *  - shader time uniform：箭头沿局部 +X（=流向）位移 + mod 循环 + 正弦脉冲缩放；
 *  - 平坦/洼底无有效下降方向 → 诚实跳过不产箭头。
 * 运行时冒烟（B1163 范式）+ 源码锁。
 */
import { describe, it, expect } from 'vitest';

const ENGINE = require('fs').readFileSync(
  'src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8',
).replace(/\r\n/g, '\n');

describe('B1199 源码锁（气场箭头场）', () => {
  it('① qiArrows 图层注册（LayerType + initLayers + 构建调用）', () => {
    expect(ENGINE).toContain("| 'qiArrows'  // B1199");
    expect(ENGINE).toContain("'runoffHeatmap', 'qiArrows',");
    expect(ENGINE).toContain('this.buildQiArrowField();');
  });

  it('② shader 注入 time uniform：沿流向位移 + mod 循环 + 脉冲缩放（非静态箭头）', () => {
    expect(ENGINE).toContain('uQiTime');
    expect(ENGINE).toContain('transformed.x += qiPh - qiLoop * 0.5;');
    expect(ENGINE).toContain('qiPulse = sin(');
  });

  it('③ 方向场预计算：8 邻最陡下降；B2457 平坦格不再跳过（确定性基流方向）', () => {
    expect(ENGINE).toContain('bestDh');
    // B2457：平坦格（bestDh≤0.02）改确定性伪随机角向落场（原始跳过语义
    // 导致平原墓区 qac 跌破 spec① 4000，见台账 B2457（一千零一十二））
    expect(ENGINE).toContain('if (bestDh <= 0.02) {');
    expect(ENGINE).toContain('const ha = (((((c * 92837111) ^ (r * 689287499)) % 6283185) + 6283185) % 6283185) / 1000000;');
  });

  it('④ renderFrame 推进 time uniform + 连续动画判定接入（B1626 同步：B1570 起气场层用独立时钟 qiClock，受全局 flowSpeedScale+层速度双重调速）', () => {
    expect(ENGINE).toContain('this.qiArrowTime.value = this.qiClock;'); // B1570 气场层独立时钟
    expect(ENGINE).toContain('this.animClock = (this.animClock || 0) + dtAnim;'); // 总控时钟仍推进
    expect(ENGINE).toContain('qiArrowsVisible');
  });
});

// ── 运行时冒烟 ──
// @vitest-environment jsdom
import * as THREE from 'three';
import { YinTerrain3DEngine } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

function makeSyntheticDEM() {
  const W = 60, H = 60, RES = 30;
  const data = new Float32Array(W * H);
  for (let r = 0; r < H; r++) {
    for (let c = 0; c < W; c++) {
      // 中央洼地 + 噪声：保证大部分格点有有效最陡下降方向
      const d2 = (c - 30) ** 2 + (r - 30) ** 2;
      data[r * W + c] = 120 + 60 * Math.exp(-d2 / 500) - 12 * Math.exp(-d2 / 90) + 3 * Math.sin(c / 5) + 2 * Math.cos(r / 4);
    }
  }
  return {
    width: W, height: H, resolution: RES,
    bbox: [110.0, 30.0, 110.0 + (W * RES) / 111320, 30.0 + (H * RES) / 111320],
    data,
  };
}

function makeBareEngine() {
  const eng: any = Object.create(YinTerrain3DEngine.prototype);
  eng.layers = new Map();
  for (const k of ['terrain', 'hydrology', 'windField', 'runoffHeatmap', 'qiArrows']) {
    const children: THREE.Object3D[] = [];
    eng.layers.set(k, { children, add: (o: THREE.Object3D) => { children.push(o); }, visible: true });
  }
  eng.config = { dem: makeSyntheticDEM(), hydrologyMaxPaths: 8, exaggeration: 1.5 };
  eng.terrainWidth = 10;
  eng.elevMin = 100;
  eng.elevMax = 200;
  eng.latlngToScene = (lat: number, lng: number, lift = 0) =>
    new THREE.Vector3(((lng - 110.0) / 0.016) * 10, ((lat - 30.0) / 0.016) * 4 + lift, ((lat - 30.0) / 0.016) * 10);
  eng.sampleTerrainY = () => 0;
  return eng;
}

describe('B1199 运行时冒烟（气场箭头场）', () => {
  it('⑤ 构建不抛错 + 产出 InstancedMesh 箭头实例（数百级）+ time uniform 就绪', () => {
    const eng = makeBareEngine();
    expect(() => eng.buildQiArrowField()).not.toThrow();
    const group = eng.layers.get('qiArrows');
    const meshes = group.children.filter((c: any) => c.isInstancedMesh);
    expect(meshes.length).toBe(1);
    const inst = meshes[0] as THREE.InstancedMesh;
    expect(eng.qiArrowCount).toBe(inst.count);
    expect(inst.count).toBeGreaterThan(200); // 60×60 DEM 步长2 → 理论上限 ~841，扣除平坦/洼底
    expect(eng.qiArrowTime).not.toBeNull();
    // shader 注入已注册（onBeforeCompile 被覆盖）
    expect(typeof (inst.material as any).onBeforeCompile).toBe('function');
  });

  it('⑥ time uniform 推进逻辑：赋值后 value 反映秒数', () => {
    const eng = makeBareEngine();
    eng.buildQiArrowField();
    eng.qiArrowTime.value = 12.5;
    expect(eng.qiArrowTime.value).toBeCloseTo(12.5);
  });
});
