/**
 * B3787 — 光晕带「每条水面带一个 Mesh」= water 图层剩余对象的主体
 *
 * 光晕材质只有「来水/去水/推测」三类（颜色不同、透明度都是 0.16），且**不参与点击拾取**
 * （`raycastAt` 没有 water_halo 分支）⇒ 顶点按类累加，每类一个 Mesh。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3787 光晕带按类合并', () => {
  it('锁1：按三类累加顶点，循环里不再 group.add 光晕', () => {
    expect(SRC).toContain('const haloBuckets = new Map<string, { positions: number[]; color: number }>();');
    expect(SRC).toContain("const haloKey = isIncoming ? 'incoming' : isOutgoing ? 'outgoing' : 'default';");
    expect(SRC).toContain('bucket.positions.push(posAttr.getX(i), posAttr.getY(i), posAttr.getZ(i));');
  });

  it('锁2：循环后每类一个 Mesh，userData 标明批量；观感参数不变（opacity 0.16 / depthWrite false）', () => {
    expect(SRC).toContain("mesh.userData = { type: 'water_halo_batch', band: key, verts: b.positions.length / 3 };");
    expect(SRC).toContain('color: b.color, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide,');
  });

  it('锁3：探针材质用完即 dispose（不泄漏一次性的 material）', () => {
    const i = SRC.indexOf('const haloProbeMat = new THREE.MeshBasicMaterial(');
    const j = SRC.indexOf('haloProbeMat.dispose();');
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
  });

  it('锁4：反证——水面带循环里不许再建 halo Mesh 挂进 group', () => {
    const i = SRC.indexOf('const halo = this.buildRibbonMesh(waterPath, widthM * 2.4');
    const j = SRC.indexOf('halo.geometry.dispose();', i);
    const body = SRC.slice(i, j);
    expect(body).not.toContain("type: 'water_halo'");
    expect(body).not.toContain('group.add(halo)');
  });
});
