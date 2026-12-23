/**
 * B3746 — OSM 顺流粒子改用 InstancedMesh（实测 1,278 draw call / 13.6 fps）
 *
 * 用户反馈"3D 卫星视图十分缓慢"。实测一帧：
 * ```
 * fps 13.6 · drawObjs 1,227 · renderer.info.render.calls 1,278 · triangles 577k
 * water 图层 688 个对象（绝大多数是"每颗水滴一个 Mesh"）
 * ```
 * 三角形只有 57 万 —— 瓶颈是 **draw call**，不是几何量。水滴几何/材质完全相同 → 天生该实例化。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ENGINE = () => fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');

describe('B3746 OSM 水滴实例化', () => {
  it('锁1：批次是 InstancedMesh，且实例数 = 水滴数', () => {
    const s = ENGINE();
    expect(s).toContain('new THREE.InstancedMesh(geo, matDrop, this.osmFlowDroplets.length)');
    expect(s).toContain('osmFlowBatch');
  });

  it('锁2：动态用法 + 关闭视锥剔除（粒子沿路径移动，剔除会误判）', () => {
    const s = ENGINE();
    expect(s).toContain('THREE.DynamicDrawUsage');
    expect(s).toContain('batch.frustumCulled = false');
  });

  it('锁3：动画必须写 instanceMatrix 并置 needsUpdate（否则实例不动）', () => {
    const s = ENGINE();
    expect(s).toContain('setMatrixAt(i, dummy.matrix)');
    expect(s).toContain('this.osmFlowBatch.instanceMatrix.needsUpdate = true');
  });

  it('锁4：重建必须先释放旧批次（几何/材质），否则重建链每次泄漏', () => {
    const s = ENGINE();
    const idx = s.indexOf('if (this.osmFlowBatch) {');
    const block = s.slice(idx, idx + 400);
    expect(block).toContain('geometry.dispose()');
    expect(block).toContain('dispose()');
    expect(block).toContain('this.osmFlowBatch = null');
  });

  it('锁5：不许再逐颗 new Mesh（回归防线）', () => {
    const s = ENGINE();
    expect(s).not.toContain('const m = new THREE.Mesh(geo, matDrop);');
  });
});
