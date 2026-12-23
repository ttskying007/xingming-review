/**
 * B1230 永久锁：风场组织化青色箭头（用户对标参考图第④点——「风向一致、有主次、持续流动」）。
 * B 编号登记理由：风场视觉组织性回归红线——
 * ① InstancedMesh 单 draw call（青色 0x67e8f9，与气场白箭头颜色区分）；
 * ② 方向=windField.windVector 全场一致（场景 z=南 → 北向分量取负）；
 * ③ 风速权重拒绝采样（确定性哈希：弱风 50% 保留、风口全保留）+ 风口箭头加大 0.9+1.6×ratio；
 * ④ shader time uniform 沿风向流动循环；⑤ renderFrame 推进与 windField 图层可见性门控；
 * ⑥ 随 updateTerrain 重建序列贴地（buildWindField 已在序列内）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const SRC = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8')
  .replace(/\r\n/g, '\n');

describe('B1230 风场组织化青色箭头锁', () => {
  it('① InstancedMesh 青色风箭头（0x67e8f9，单 draw call）', () => {
    // B3415：材质字面量随视觉迭代微调；锁意=青色（0x67e8f9）透明 basic 材质
    expect(SRC).toContain('0x67e8f9');
    expect(SRC).toMatch(/new THREE\.MeshBasicMaterial\(\{[^}]*transparent: true/);
    expect(SRC).toContain('new THREE.InstancedMesh(wGeo, wMat, wMats.length)');
  });

  it('② 方向一致：windVector 场景映射 z=南取负', () => {
    expect(SRC).toContain('const wDz = -wind.windVector.y; // 场景 z=南（geoToScene），北向分量取负');
  });

  it('③ 风速权重拒绝采样（确定性哈希）+ 风口加大', () => {
    expect(SRC).toContain('const keepW = 0.5 + 0.5 * ratio;');
    expect(SRC).toContain('const sz = 0.9 + 1.6 * ratio; // 风口加大');
  });

  it('④ 流动循环 shader：uWindTime + 沿 +X 位移 mod 循环', () => {
    expect(SRC).toContain("shader.uniforms.uWindTime = wTime;");
    expect(SRC).toContain('transformed.x += wPh - wLoop * 0.5;');
  });

  it('⑤ renderFrame 时间推进 + windField 可见性门控', () => {
    expect(SRC).toContain("if (this.windArrowTime && this.layers.get('windField')?.visible) {");
  });

  it('⑥ 诚实化标注：算法风矢量非 CFD，流线管承载偏折', () => {
    expect(SRC).toContain('诚实化：方向为算法风矢量（地形暴露度经验口径，非 CFD）；未做逐点绕流偏折（流线管已表达偏折）');
  });
});
