/**
 * B3823 — 风场流线合批（13 条 TubeGeometry → 1 个 Mesh），拾取按面回填 `avgRatio`
 *
 * 材质本来就相同（`vertexColors + opacity 0.55`）；拾取只用 `avgRatio`（面板按它判 upwind/shelter）。
 * TubeGeometry 是**索引几何**，先 `toNonIndexed()` 再拼，`faceIndex` 语义与合批前一致。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3823 风场流线合批', () => {
  it('锁1：顶点/颜色拼接 + 段表（avgRatio/bonus 搬进 data）', () => {
    expect(SRC).toContain('const windPos: number[] = [];');
    expect(SRC).toContain('const windCol: number[] = [];');
    expect(SRC).toContain('windSegments.push({ faceStart: windFaces, faceEnd: windFaces + tris - 1, data: { avgRatio, bonus } });');
    expect(SRC).toContain('const nonIdx = lineGeo.index ? lineGeo.toNonIndexed() : lineGeo;');
  });

  it('锁2：一个 Mesh 画完，观感不变（vertexColors + opacity 0.55）', () => {
    expect(SRC).toContain("mesh.userData = { type: 'wind_streamline_batch', tubeCount: windTubes, segments: windSegments };");
    expect(SRC).toContain('new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })');
  });

  it('锁3：拾取还原 upwind/shelter/neutral（阈值不变）；旧分支保留', () => {
    expect(SRC).toContain("if (ud?.type === 'wind_streamline_batch') {");
    expect(SRC).toContain("zone: ratio > 1.05 ? 'upwind' : ratio < 0.85 ? 'shelter' : 'neutral',");
    expect(SRC).toContain("if (ud?.type === 'wind_streamline' || ud?.type === 'wind_particle') {");
  });

  it('锁4：反证——循环里不许再逐条 group.add 流线 Mesh', () => {
    const i = SRC.indexOf('for (const { cell: [sc, sr], bonus } of allStarts)');
    const j = SRC.indexOf('// B3823：一次画完所有流线', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain("type: 'wind_streamline', avgRatio");
    expect(body).not.toContain('group.add(line)');
    expect(body).toContain('windTubes += 1;');
  });

  it('锁5：层内计数（输入线数 / 画出管数 / Mesh 数）', () => {
    expect(SRC).toContain('this.layerCounters.windStreamlinesIn = allStarts.length;');
    expect(SRC).toContain('this.layerCounters.windStreamlineTubes = windTubes;');
    expect(SRC).toContain('this.layerCounters.windStreamlineMeshes = windPos.length >= 9 ? 1 : 0;');
  });
});
