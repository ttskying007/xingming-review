/**
 * B3778 — 雨幕「每滴一个 Mesh」= 128 次 draw call（三角形只有 41.8 万）
 *
 * 实测（B3778 前，秦始皇陵 3D）：一帧 829 draw call / 21 fps。
 * byLayer：rain 128、windField 145、roads 151 —— 瓶颈是调用次数，不是几何量（同 B3746 结论）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3778 雨幕实例化', () => {
  it('锁1：雨滴用 InstancedMesh 批量绘制（1 次调用），且逐帧写实例矩阵', () => {
    expect(SRC).toContain('const batch = new THREE.InstancedMesh(geo, mat, count);');
    expect(SRC).toContain('batch.setMatrixAt(i, m4);');
    expect(SRC).toContain('batch.instanceMatrix.needsUpdate = true;');
    expect(SRC).toContain('private rainBatch: THREE.InstancedMesh | null = null;');
  });

  it('锁2：动画仍按原公式（时间累计 + 落地重生），只是写进矩阵而不是 mesh.position', () => {
    const i = SRC.indexOf('private updateRainCurtain(nowMs: number)');
    const j = SRC.indexOf('private disposeRainResources', i);
    const body = SRC.slice(i, j);
    expect(body).toContain('d.t += dt;');
    expect(body).toContain('const y = d.topY - d.fallPerSec * d.t;');
    expect(body).toContain('batch.setMatrixAt(d.index, m4);');
    // 反证：不许再对单个 mesh 设位置（那意味着还有 N 个对象）
    expect(body).not.toContain('d.mesh.position.set');
  });

  it('锁3：重建/释放时清掉 batch 引用（避免指向已释放的实例）', () => {
    expect(SRC).toContain('this.rainBatch = null;   // B3778');
  });

  it('锁4：矩阵对象复用（不在每帧 new Matrix4）', () => {
    expect(SRC).toContain('private rainMatrix: THREE.Matrix4 | null = null;');
    expect(SRC).toContain('const m4 = this.rainMatrix ?? (this.rainMatrix = new THREE.Matrix4());');
  });
});
