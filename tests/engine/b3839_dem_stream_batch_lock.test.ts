/**
 * B3839 — DEM 兑底水系合批（实测该场景 `dem_stream` **52 个 TubeGeometry** → 1 个 Mesh）
 *
 * 判据三条：
 * ①每条管共用同一份 `tubeMat`；②几何差异只在"路径 + 半径"（半径已烘进顶点）；
 * ③`dem_stream` 的 userData **全仓无读者**（raycast 无该分支；`fallbackBodies` 是另一条数据通道，
 *   供 GeoJSON 导出与顺流粒子，**不依赖** mesh 的 userData）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3839 DEM 兑底水系合批', () => {
  it('锁1：顶点累加（toNonIndexed 后 concat）+ 循环里不再建 Mesh', () => {
    expect(SRC).toContain('const streamPos: number[] = [];');
    expect(SRC).toContain('const nonIdx = tubeGeo.index ? tubeGeo.toNonIndexed() : tubeGeo;');
    const i = SRC.indexOf('for (const line of ext.lines) {');
    const j = SRC.indexOf('B3839：所有 DEM 兑底水系管合成一个 Mesh', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain('group.add(');
    expect(body).not.toContain('new THREE.Mesh(');
    expect(body).toContain('streamTubes += 1;');
  });

  it('锁2：一个 Mesh + userData 记条数，观感参数不变（同一 tubeMat / renderOrder=2）', () => {
    expect(SRC).toContain("mesh.userData = { type: 'dem_stream_batch', count: streamTubes, name: 'DEM提取水系' };");
    expect(SRC).toContain('const mesh = new THREE.Mesh(merged, tubeMat);');
    expect(SRC).toContain('mesh.renderOrder = 2; // B1571：水系层（spec②）');
  });

  it('锁3：层内计数（输入条数 / 合成 Mesh 数）', () => {
    expect(SRC).toContain('this.layerCounters.demStreamTubes = streamTubes;');
    expect(SRC).toContain('this.layerCounters.demStreamMeshes = streamPos.length >= 9 ? 1 : 0;');
  });

  it('锁4：`dem_stream` 的旧 userData 不再写入（只允许注释提到）', () => {
    const LF = String.fromCharCode(10);
    const code = SRC.split(LF).filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join(LF);
    expect((code.match(/type: 'dem_stream'/g) ?? []).length).toBe(0);
    expect(code).toContain("type: 'dem_stream_batch'");
  });

  it('锁5：`fallbackBodies` 通道不受影响（GeoJSON 导出/顺流粒子仍拿到每条线）', () => {
    const i = SRC.indexOf('for (const line of ext.lines) {');
    const j = SRC.indexOf('B3839：所有 DEM 兑底水系管合成一个 Mesh', i);
    expect(SRC.slice(i, j)).toContain('fallbackBodies.push({');
    expect(SRC.slice(j, j + 1200)).toContain('this.buildOsmWaterFlow(fallbackBodies);');
  });
});
