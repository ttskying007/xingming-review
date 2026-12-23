/**
 * B3779 — 风场粒子「每颗一个 Mesh」= windField 图层 145 个对象
 *
 * 实测（B3778 后，秦始皇陵 3D）：706 draw call / 23.5 fps；
 * byLayer：windField **145**、roads 151、water 100 —— 风场粒子（每流线 4–16 颗，最多 640）是最大可压一处。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3779 风场粒子实例化', () => {
  it('锁1：批量容器按「流线数 × 16」预分配，实际数量用 count 收口', () => {
    expect(SRC).toContain('Math.max(1, count * 16),');
    expect(SRC).toContain('windBatch.count = windIdx;');
    expect(SRC).toContain('windBatch.instanceMatrix.needsUpdate = true;');
  });

  it('锁2：循环里不再每颗 new Mesh/Geometry（反证）', () => {
    const i = SRC.indexOf('const perPath = Math.max(4, Math.min(16');
    const j = SRC.indexOf('this.applyFlowDropletPositions();', i);
    const body = SRC.slice(i, j);
    expect(body).toContain('batch: windBatch, index: windIdx');
    expect(body).not.toContain('new THREE.Mesh(');
    expect(body).not.toContain('new THREE.SphereGeometry(');
  });

  it('锁3：位置更新分流——批量写矩阵、单个写 mesh.position，批量统一标脏', () => {
    const i = SRC.indexOf('private applyFlowDropletPositions()');
    const j = SRC.indexOf('private updateFlowAnimation', i);
    const body = SRC.slice(i, j);
    expect(body).toContain('d.batch.setMatrixAt(d.index, m4);');
    expect(body).toContain('d.mesh?.position.copy(p);');
    expect(body).toContain('for (const b of dirty) b.instanceMatrix.needsUpdate = true;');
  });

  it('锁4：重建风场时清批量引用；矩阵对象复用', () => {
    expect(SRC).toContain('this.windParticleBatch = null;');
    expect(SRC).toContain('const m4 = this.flowMatrix ?? (this.flowMatrix = new THREE.Matrix4());');
  });
});
