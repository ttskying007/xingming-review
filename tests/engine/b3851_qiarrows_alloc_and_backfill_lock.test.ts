/**
 * B3851 — 箭头场剩下两处（B3850 已把 103ms 压到 86ms，并给出分布 `mainLoop 58 / backfill 26`）
 *
 * ①`backfill`：`rejected.sort((a,b)=>a.w-b.w)` 整体排序（数万条）。
 *   关键事实：`w` 来自 `(((hash % 1000)+1000)%1000)/1000` ⇒ **只有 1000 个离散值**
 *   ⇒ 计数排序（桶内保持原序）= 与"稳定 sort 后取前 need 个"**逐条等价**，O(n log n) → O(n)。
 * ②`mainLoop`：每个箭头 `new THREE.Matrix4().compose(...)` 一次（≈10k 个对象）+ 逐条 `setMatrixAt`。
 *   改成复用 `mtx` 写入预分配 `Float32Array`，实例化时整块 `set()`。
 *   `Matrix4.toArray` 是列主序，与 `instanceMatrix` 的布局一致 ⇒ 视觉/拾取完全不变。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import * as THREE from 'three';

const SRC = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');

describe('B3851 箭头场分配与补采', () => {
  it('锁1：补采用计数排序（1000 桶），不再整体 sort', () => {
    expect(SRC).toContain('const BUCKETS = 1000;');
    expect(SRC).toContain('const counts = new Int32Array(BUCKETS);');
    expect(SRC).toContain('const order = new Int32Array(rejected.length);');
    expect(SRC).toContain('const rej = rejected[order[k]];');
    expect(SRC).not.toContain('rejected.sort((a, b) => a.w - b.w);');
  });

  it('锁2：矩阵改为复用 + 扁平数组（不再逐箭头 new Matrix4 / setMatrixAt）', () => {
    expect(SRC).toContain('const arrowMatData = new Float32Array(maxArrows * 16);');
    expect(SRC).toContain('const pushArrow = () => {');
    expect(SRC).toContain('mtx.toArray(arrowMatData, arrowCount * 16);');
    expect(SRC).toContain('(inst.instanceMatrix.array as Float32Array).set(arrowMatData.subarray(0, arrowCount * 16));');
    expect(SRC).not.toContain('inst.setMatrixAt(i, mats[i]);');
    expect(SRC).not.toContain('new THREE.Matrix4().compose(pos');
  });

  it('锁3（等价性）：列主序 toArray → instanceMatrix 与 compose+setMatrixAt 结果逐元素相同', () => {
    const pos = new THREE.Vector3(1.5, 2.5, -3.25);
    const quat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.7);
    const scale = new THREE.Vector3(2, 2, 2);
    const ref = new THREE.Matrix4().compose(pos, quat, scale);
    // 复用路径
    const mtx = new THREE.Matrix4();
    const buf = new Float32Array(16);
    mtx.compose(pos, quat, scale);
    mtx.toArray(buf, 0);
    const inst = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial(), 1);
    (inst.instanceMatrix.array as Float32Array).set(buf);
    for (let i = 0; i < 16; i++) {
      // instanceMatrix 存的是 Float32 ⇒ 用 fround 比对（旧路径 setMatrixAt 也是同一次 f32 截断）
      expect((inst.instanceMatrix.array as Float32Array)[i]).toBe(Math.fround(ref.elements[i]));
    }
  });

  it('锁4（等价性）：计数排序取前 need 个 === 稳定 sort 取前 need 个（同一批离散权重）', () => {
    // 用真实权重形态：hash%1000/1000
    const rejected: Array<{ w: number; id: number }> = [];
    for (let i = 0; i < 5000; i++) {
      const h = (i * 73856093) ^ (i * 19349663);
      const w = (((h % 1000) + 1000) % 1000) / 1000;
      rejected.push({ w, id: i });
    }
    const need = 1300;
    const bySort = [...rejected].sort((a, b) => a.w - b.w).slice(0, need).map((x) => x.id);
    // 计数排序（桶内保序）
    const BUCKETS = 1000;
    const bucketOf = (w: number) => Math.min(BUCKETS - 1, Math.max(0, Math.round(w * BUCKETS)));
    const counts = new Int32Array(BUCKETS);
    for (const rj of rejected) counts[bucketOf(rj.w)] += 1;
    const starts = new Int32Array(BUCKETS);
    let acc = 0;
    for (let b = 0; b < BUCKETS; b++) { starts[b] = acc; acc += counts[b]; }
    const order = new Int32Array(rejected.length);
    for (let i = 0; i < rejected.length; i++) order[starts[bucketOf(rejected[i].w)]++] = i;
    const byCounting = Array.from(order.slice(0, need)).map((i) => rejected[i].id);
    expect(byCounting).toEqual(bySort);
  });
});
