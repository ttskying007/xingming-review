/**
 * B3785 — 水面带「每条一个 Mesh」= water 图层 61 个对象的主体
 *
 * 水面带不参与点击拾取（`raycastAt` 只认 vein_water / hydrology / wind / road 等），
 * 而材质参数只依赖「推测 / 来水 / 去水 / 其它」四类 ⇒ 同类顶点拼进同一 BufferGeometry。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3785 水面带按类合并', () => {
  it('锁1：按材质类别归并（四类键），顶点累加而非每条建几何', () => {
    expect(SRC).toContain('const bandGroups = new Map<string,');
    expect(SRC).toContain("const bandKey = isInferred ? 'inferred' : isIncoming ? 'incoming' : isOutgoing ? 'outgoing' : 'default';");
    expect(SRC).toContain('for (const v of verts) bandGroup.verts.push(v);');
  });

  it('锁2：循环后每类一个 Mesh，userData 标明批量', () => {
    expect(SRC).toContain('for (const [key, g] of bandGroups) {');
    expect(SRC).toContain("mesh.userData = { type: 'water_band_batch', band: key, verts: g.verts.length / 3 };");
  });

  it('锁3：反证——循环里不许再建水面带几何/材质', () => {
    const i = SRC.indexOf('const bandKey = isInferred');
    const j = SRC.indexOf('this.waterRenderPaths.push(', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain('new THREE.MeshStandardMaterial(');
    expect(body).not.toContain('new THREE.Mesh(');
  });

  it('锁4：材质参数仍按类区分（推测半透明/来水去水不透明）', () => {
    expect(SRC).toContain('opacity: isInferred ? 0.5 : 0.72,');
    expect(SRC).toContain("emissiveIntensity: key === 'inferred' ? 0.22 : 0.35,");
  });
});
