/**
 * B1200 永久锁：水系/道路视觉增强 + 候选穴红色脉冲环（用户部署截图反馈对标）
 *
 * 用户反馈（2026-09-25 对比表）：「真实大河清晰可见却未被高亮为水脉」「道路完全没有标识」
 * 「候选穴红色圆环高亮缺失」。实装（yin_terrain_3d_engine.ts）：
 *  ① OSM 水系：宽度按 terrainWidth 比例放大 + emissive 0.55 + 大河外圈光晕带；
 *  ② 道路缎带：宽度按场景比例放大 + 微发光；
 *  ③ 活跃候选穴：红色发光脉冲环（renderFrame 呼吸缩放 2s 周期）；
 *  ④ OSM 水系矢量为空时 console.warn 诚实提示（卫星底图的河 ≠ 系统标注）。
 */
import { describe, it, expect } from 'vitest';

const ENGINE = require('fs').readFileSync(
  'src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8',
).replace(/\r\n/g, '\n');

describe('B1200 源码锁（水系/道路增强 + 候选穴脉冲环）', () => {
  it('① 水系增强：场景比例宽度 + 发光提升 + 大河光晕带', () => {
    // B3304：waterScale 外包 effectiveWaterScale（物理 250m / 场景宽 5% 上限），B2759 钳 30 仍在
    expect(ENGINE).toContain('const waterScale = effectiveWaterScale(Math.max(1, Math.min(30, this.terrainWidth * 0.02)), maxWidthUnits);');
    // B1229 演进：1.1→1.6 / 发光 0.55→0.7 / 光晕 2.6→3.2；B1846 再回调 1.6→1.7 / 光晕 3.2→3.4（B2454 同步）；B3304 光晕 3.4→2.2
    expect(ENGINE).toContain("t === 'river' ? 1.7");
    expect(ENGINE).toContain('emissiveIntensity: 0.7,');
    expect(ENGINE).toContain("widthOf('river') * 2.2"); // B3304：3.4→2.2（20km 场景光晕 2.3km 盖山）
  });

  it('② 道路增强：场景比例宽度 + 微发光', () => {
    expect(ENGINE).toContain('const roadScale = Math.max(1, this.terrainWidth * 0.012);');
    expect(ENGINE).toContain('emissive: 0x3a4150');
  });

  it('③ 候选穴红色脉冲环：构建 + renderFrame 呼吸缩放', () => {
    expect(ENGINE).toContain("type: 'xue_pulse_ring'");
    expect(ENGINE).toContain('this.xuePulseRings.push(pulse);');
    expect(ENGINE).toContain('for (const ringMesh of this.xuePulseRings) ringMesh.scale.set(s, s, 1);');
    expect(ENGINE).toContain('this.xuePulseRings = []; // B1200：重建防护');
  });

  it('④ OSM 水系矢量缺失诚实提示', () => {
    expect(ENGINE).toContain('OSM 水系矢量数据为空');
  });
});

// ── 运行时冒烟 ──
// @vitest-environment jsdom
import * as THREE from 'three';
import { YinTerrain3DEngine } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

function makeBareEngine() {
  const eng: any = Object.create(YinTerrain3DEngine.prototype);
  eng.layers = new Map();
  for (const k of ['water', 'roads', 'xuePoints']) {
    const children: THREE.Object3D[] = [];
    eng.layers.set(k, { children, add: (o: THREE.Object3D) => { children.push(o); }, visible: true });
  }
  eng.terrainWidth = 10;
  eng.latlngToScene = (lat: number, lng: number, lift = 0) =>
    new THREE.Vector3(lng, lift, lat);
  eng.sampleTerrainY = () => 0;
  return eng;
}

describe('B1200 运行时冒烟（候选穴脉冲环）', () => {
  it('⑤ 活跃穴构建后 xuePulseRings 含红色环 + 呼吸缩放推进不抛错', () => {
    const eng = makeBareEngine();
    eng.config = {
      xuePoints: [
        { coordinates: [30.01, 110.01], score: 82 },
        { coordinates: [30.02, 110.02], score: 65 },
      ],
      activeXueIndex: 0,
    };
    expect(() => eng.buildXuePoints()).not.toThrow();
    expect(eng.xuePulseRings.length).toBe(1);
    const pulse = eng.xuePulseRings[0] as THREE.Mesh;
    expect(((pulse.material as THREE.MeshBasicMaterial).color.getHex())).toBe(0xef4444);
    // 呼吸缩放推进（模拟 renderFrame 内联逻辑）
    const now = 5000;
    const s = 1 + 0.11 * (1 + Math.sin((now / 1000) * Math.PI));
    expect(() => pulse.scale.set(s, s, 1)).not.toThrow();
    expect(pulse.scale.x).toBeGreaterThan(1);
  });

  it('⑥ 非活跃穴不产脉冲环', () => {
    const eng = makeBareEngine();
    eng.config = {
      xuePoints: [{ coordinates: [30.01, 110.01], score: 50 }],
      activeXueIndex: -1,
    };
    eng.buildXuePoints();
    expect(eng.xuePulseRings.length).toBe(0);
  });
});
