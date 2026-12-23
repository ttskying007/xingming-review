/**
 * B1206 永久锁：四神发光球体（用户参考图对标）——
 * 基准图「青龙/白虎/朱雀/玄武球体 + 候选穴红色圆环」中圆环已由 B1200 实装，
 * 本批补四神球体形态（评分驱动半径/发光；锥体保留为朝向指示）。
 */
import { describe, it, expect } from 'vitest';

const SRC = require('fs').readFileSync(
  'src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf-8',
).replace(/\r\n/g, '\n');

describe('B1206 源码锁（四神球体）', () => {
  it('① buildFourSymbols 内新增 SphereGeometry 球体（评分驱动半径 0.22+score/100*0.28）', () => {
    expect(SRC).toContain('B1206：四神发光球体（用户参考图对标「青龙白虎朱雀玄武球体」）');
    expect(SRC).toContain('const sr = 0.22 + (score / 100) * 0.28;');
    expect(SRC).toContain('new THREE.SphereGeometry(sr, 16, 12)');
  });

  it('② 球体发光随评分增强且可点击（同 fourSymbol 详情链）', () => {
    expect(SRC).toContain('emissiveIntensity: 0.35 + (score / 100) * 0.4,');
    expect(SRC).toContain("sphere.userData = { type: 'fourSymbol', name: sym.name, score };");
  });

  it('③ 锥体朝向指示保留（不破坏既有四神扇区/点击语义）', () => {
    expect(SRC).toContain('const cone = new THREE.Mesh(coneGeo, coneMat);');
    expect(SRC).toContain("cone.userData = { type: 'fourSymbol', name: sym.name, score };");
  });
});
