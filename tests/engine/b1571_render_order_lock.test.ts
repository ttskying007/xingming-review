/**
 * B1571 渲染顺序锁（规格②：地形→道路→水系→箭头场→标注）
 *
 * 阴宅 3D 透明物件 renderOrder 分层：
 *   天空 -1 / 地形 0（默认）→ 道路 1 → 水系 2 → 箭头场（气场/风）3 → 标注 sprite 4。
 * 此前道路与文字标注均无 renderOrder（与地形同层 0，透明排序穿插隐患）→ 本轮修复。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ENGINE = readFileSync(
  resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'),
  'utf-8',
);

describe('B1571 渲染顺序锁（spec②）', () => {
  it('道路层 renderOrder=1（虚线山路 + 贴地缎带）', () => {
    expect(ENGINE).toContain('line.renderOrder = 1; // B1571：道路层在标注之前（spec②）');
    // B3805：车行道路按材质合批（段表保 name 拾取），renderOrder 仍在 1
    expect(ENGINE).toContain('batch.renderOrder = 1; // B1571：道路层在标注之前（spec②）');
    expect(ENGINE).toContain("batch.userData = { type: 'road_batch', segments: roadSegments, count: roadKept };");
  });

  it('水系层 renderOrder=2（OSM 水/光晕/兑底管/DEM 水面/光晕）', () => {
    // B3795：OSM 水体按材质合批（主体 1 + 光晕 1），renderOrder 仍在 2
    expect(ENGINE).toContain("mesh.userData = { type: 'osm_water_batch', count: osmNames.length, names: osmNames.slice(0, 40) };");
    expect(ENGINE).toContain("mesh.userData = { type: 'osm_water_halo_batch', count: osmNames.length };");
    // B3795：OSM 光晕随水体合批（不再逐条内联挂载），但仍在 renderOrder=2 的水系层
    expect(ENGINE).toContain("const mesh = new THREE.Mesh(geo, haloMat);");
    expect(ENGINE).toContain('mesh.renderOrder = 2;');
    // B3839：DEM 兑底水系合批后逐条 tube 变成合成 mesh（renderOrder 仍在 2）
    expect(ENGINE).toContain('mesh.renderOrder = 2; // B1571：水系层（spec②）');
    expect(ENGINE).toContain("mesh.renderOrder = 2; // B1571：水系层（spec②）");
    // B3787：DEM 水系光晕改为按类合批（每类一个 Mesh），renderOrder 仍在 2
    expect(ENGINE).toContain('mesh.renderOrder = 2;');
    expect(ENGINE).toContain("mesh.userData = { type: 'water_halo_batch', band: key, verts: b.positions.length / 3 };");
  });

  it('箭头场 renderOrder=3（气场/风 InstancedMesh）保持不变', () => {
    expect((ENGINE.match(/\.renderOrder = 3;/g) ?? []).length).toBeGreaterThanOrEqual(3); // wInst + inst + dial
  });

  it('标注层 renderOrder=4（makeTextSprite 统一）', () => {
    expect(ENGINE).toContain('sp.renderOrder = 4; // B1571：标注层最后渲染（spec②：地形→道路→水系→箭头→标注）');
  });
});
