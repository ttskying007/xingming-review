/**
 * B3795 — OSM 水体按材质合批（≤20 条各一个 Mesh → 主体 1 + 光晕 1）
 *
 * 三条前提都成立才动手：
 *  ① 几何差异只在"路径 + 宽度"，宽度在 `buildRibbonMesh` 内已烘进顶点，材质同一实例；
 *  ② `userData.name` **没有读者**（`raycastAt` 无 `osm_water` 分支，前端也没有该 type 的面板）；
 *  ③ 光晕共用 `haloMat`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

/** 去掉注释行（只留代码），用于"代码里不许再出现旧 userData"这类判据 */
function codeOnly(text: string): string {
  const LF = String.fromCharCode(10);
  return text
    .split(LF)
    .filter((line) => !/^\s*(\*|\/\/|\/\*)/.test(line))
    .join(LF);
}

describe('B3795 OSM 水体合批', () => {
  it('锁1：顶点搬进两个 bucket（主体/光晕），各建一个 Mesh', () => {
    expect(SRC).toContain('const osmPos: number[] = [];');
    expect(SRC).toContain('const osmHaloPos: number[] = [];');
    expect(SRC).toContain("mesh.userData = { type: 'osm_water_batch', count: osmNames.length, names: osmNames.slice(0, 40) };");
    expect(SRC).toContain("mesh.userData = { type: 'osm_water_halo_batch', count: osmNames.length };");
  });

  it('锁2：观感不变——仍用同一份 mat / haloMat，renderOrder 仍是 2', () => {
    expect(SRC).toContain('const mesh = new THREE.Mesh(geo, mat);');
    expect(SRC).toContain('const mesh = new THREE.Mesh(geo, haloMat);');
    const i = SRC.indexOf('const osmPos: number[] = [];');
    const j = SRC.indexOf('osm_water_halo_batch', i);
    expect(SRC.slice(i, j)).toContain('mesh.renderOrder = 2;');
  });

  it('锁3：反证——循环里不许再往 group 里挂单个水体 Mesh', () => {
    // B4588 按能力迁移：上限 20 → 常量（现 800）
    const i = SRC.indexOf('for (const wb of osmWaterBodies.slice(0, OSM_WATER_MAX))');
    const j = SRC.indexOf('if (osmPos.length >= 9)', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain('group.add(');
    expect(body).toContain('collect(');
  });

  it('锁4：代码里不许再出现旧的 `osm_water` userData（注释里解释原因可以）', () => {
    const code = codeOnly(SRC);
    expect((code.match(/'osm_water'/g) ?? []).length).toBe(0);
    expect(code).toContain("type: 'osm_water_batch'");
  });
});
