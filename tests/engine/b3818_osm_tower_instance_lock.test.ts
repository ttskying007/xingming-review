/**
 * B3818 — 通信塔等构筑物改 InstancedMesh（30 个对象 → 1）
 *
 * 依据：`osm_tower` 的 userData **全仓无读者**（`raycastAt` 无此分支、前端无对应面板），
 * 合并不丢交互；名称/类型留在 `userData.names` 便于核对。标签 sprite 不合并（每张纹理文字不同）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3818 构筑物实例化', () => {
  it('锁1：参数收集 + 一次实例化（单 Mesh + 逐实例矩阵）', () => {
    expect(SRC).toContain('const towerSpecs: Array<{ x: number; y: number; z: number; h: number }> = [];');
    expect(SRC).toContain('const inst = new THREE.InstancedMesh(towerGeo, towerMat, towerSpecs.length);');
    expect(SRC).toContain("inst.userData = { type: 'osm_tower_batch', count: towerSpecs.length, names: towerNames.slice(0, 40) };");
  });

  it('锁2：反证——循环里不许再逐个建 Mesh 并挂到 group', () => {
    // B4503 把塔循环的上限从 `.slice(0,30)` 改成 `towersAll.slice(0, TOWER_CAP)`（截断可见 + 上限 300）
    // ⇒ 锁**能力**：从"收集 towerSpecs"到"实例化"之间不许出现逐个 Mesh（不锁具体那一行字面量，B3630/B3933）
    const i = SRC.indexOf('const towerSpecs: Array<');
    const j = SRC.indexOf('if (towerSpecs.length > 0)', i);
    expect(i, '找不到 towerSpecs 声明（锚点失效，先确认实现仍存在）').toBeGreaterThan(0);
    expect(j, '找不到实例化分支').toBeGreaterThan(i);
    const body = SRC.slice(i, j);
    expect(body).toContain('towerSpecs.push(');
    expect(body).not.toContain('new THREE.Mesh(');
    // 塔本体不许再逐个挂（**标签 sprite 仍逐条挂**，那是另一类对象）
    expect(body).not.toContain('group.add(mesh)');
    expect(body).toContain('towerSpecs.push(');
  });

  it('锁3：观感不变（同一份颜色/透明度/自发光参数）', () => {
    expect(SRC).toContain('color: 0xef4444, transparent: true, opacity: 0.85,');
    expect(SRC).toContain('emissive: 0x7f1d1d, emissiveIntensity: 0.6, roughness: 0.7,');
    expect(SRC).toContain('inst.renderOrder = 1;');
  });

  it('锁4：层内计数（输入塔数 / 实例化 Mesh 数）', () => {
    expect(SRC).toContain('this.layerCounters.roadsTowersIn = towerSpecs.length;');
    expect(SRC).toContain('this.layerCounters.roadsTowerMeshes = towerSpecs.length > 0 ? 1 : 0;');
  });

  it('锁5：`osm_tower` 在代码里不再被写入（只允许注释解释）', () => {
    const LF = String.fromCharCode(10);
    const code = SRC.split(LF).filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join(LF);
    expect((code.match(/type: 'osm_tower'/g) ?? []).length).toBe(0);
    expect(code).toContain("type: 'osm_tower_batch'");
  });
});
