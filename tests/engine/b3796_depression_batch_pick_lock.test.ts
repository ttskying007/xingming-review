/**
 * B3796 — 洼地：水面按深度色合批 + 洼心柱实例化，**拾取不丢**
 *
 * 原来每个盆地 1 个水面 Mesh（独立材质）+ 1 个洼心柱 Mesh = 最多 48 个对象。
 * 关键约束是 B1135 的洼地面板（`basinId/depth/areaKm2/fillTimeMin/...`）——合批不能把拾取丢掉。
 *
 * 做法：
 *  - 水面按「深度色阶（4 档）」合并，每类一个 Mesh；每个盆地在合并几何里占**一段连续三角形**，
 *    记 `segments=[{faceStart, faceEnd, data}]`；raycast 命中后按 `faceIndex` **二分**回填同一份 `data`；
 *  - 洼心柱本来就不参与拾取（`raycastAt` 没有 `depression_sink` 分支）⇒ 直接 InstancedMesh（逐实例位置/高度/颜色）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3796 洼地合批', () => {
  it('锁1：水面按深度色分桶，段表记录 faceStart/faceEnd/data', () => {
    expect(SRC).toContain('const waterBuckets = new Map<number, { verts: number[]; faces: number; segments: DepSegment[] }>();');
    expect(SRC).toContain('faceStart: bucket.faces,');
    expect(SRC).toContain('faceEnd: bucket.faces + tris - 1,');
    expect(SRC).toContain("mesh.userData = { type: 'depression_water_batch', segments: bucket.segments };");
  });

  it('锁2：拾取用 faceIndex 二分，返回的 data 形状与合批前一致（B1135 面板字段不少）', () => {
    expect(SRC).toContain("if (ud?.type === 'depression_water_batch')");
    // 二分已抽成纯函数 `findDepressionSegment`（锁3b 行为验证），这里锁接线
    expect(SRC).toContain('const found = findDepressionSegment(');
    expect(SRC).toContain('if (found) return { type: \'depression\', data: found.data };');
    // 数据字段仍在打包处（合批前的同一份）
    for (const f of ['basinId: b.id', 'depth: b.maxDepth', 'areaKm2: b.areaKm2', 'fillTimeMin: fill.fillTimeMin', 'fillBasis:']) {
      expect(SRC).toContain(f);
    }
  });

  it('锁3：洼心柱实例化（单 Mesh + 逐实例颜色），且不再逐个 group.add', () => {
    expect(SRC).toContain('const inst = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarSpecs.length);');
    // B3798：柱子可拾取后 userData 多带 per[]（instanceId → 盆地数据）
    expect(SRC).toContain("type: 'depression_sink_batch', count: pillarSpecs.length,");
    expect(SRC).toContain('per: pillarSpecs.map((sp) => sp.data),');
    const i = SRC.indexOf('for (const b of basins)', SRC.indexOf('private buildDepressions'));
    const j = SRC.indexOf('每类深度色一个水面 Mesh', i); // 循环后的建 Mesh 段（其内才允许 group.add）
    const body = SRC.slice(i, j);
    expect(body).not.toContain('group.add(');
    expect(body).toContain('pillarSpecs.push(');
  });

  it('锁3b（行为·纯函数）：faceIndex → 盆地段的二分边界正确（首/末/空洞/越界/非整数）', async () => {
    const { findDepressionSegment } = await import('../../src/engine/fengshui/yin/yin_terrain_3d_engine');
    const segs = [
      { faceStart: 0, faceEnd: 1, data: { basinId: 'b1' } },
      { faceStart: 2, faceEnd: 9, data: { basinId: 'b2' } },
      { faceStart: 12, faceEnd: 13, data: { basinId: 'b3' } }, // 10/11 是空洞（理论上不会出现，但必须安全）
    ];
    const id = (r: { data: Record<string, unknown> } | null) => (r ? r.data.basinId : null);
    expect(id(findDepressionSegment(segs, 0))).toBe('b1');
    expect(id(findDepressionSegment(segs, 1))).toBe('b1');
    expect(id(findDepressionSegment(segs, 2))).toBe('b2');
    expect(id(findDepressionSegment(segs, 9))).toBe('b2');
    expect(id(findDepressionSegment(segs, 10))).toBeNull();   // 空洞
    expect(id(findDepressionSegment(segs, 12))).toBe('b3');
    expect(id(findDepressionSegment(segs, 14))).toBeNull();   // 越界
    expect(id(findDepressionSegment(segs, -1))).toBeNull();
    expect(id(findDepressionSegment(segs, Number.NaN))).toBeNull();
    expect(id(findDepressionSegment([], 0))).toBeNull();
    // 非整数按 floor 处理（three 给的 faceIndex 恒为整数，这里防的是上游意外）
    expect(id(findDepressionSegment(segs, 2.7))).toBe('b2');
  });

  it('锁4：兼容旧形状（合批前的 depression_water 分支保留，避免历史数据/其它构建路径踩空）', () => {
    expect(SRC).toContain("if (ud?.type === 'depression_water') {");
    expect(SRC).toContain("return { type: 'depression', data: ud };");
  });
});
