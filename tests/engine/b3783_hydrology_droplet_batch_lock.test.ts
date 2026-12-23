/**
 * B3783 — 水文水滴「每颗一个 Mesh」= hydrology 图层 43 个对象
 *
 * 实测（B3780 后）：562 draw call / 57–58 fps；byLayer `hydrology 43`（每颗水滴独立 SphereGeometry+Mesh）。
 * 水滴只在**半径**（按流 class/雨强）与**颜色**上不同 ⇒ 单位球 + 每实例缩放/颜色即可一次画完；
 * B1147 的拾取信息（flowClass/velocityMs/travelMin）随 `per[]` 保留，命中按 `instanceId` 取回。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');

describe('B3783 水文水滴实例化', () => {
  it('锁1：收集参数后一次实例化，颜色走 instanceColor，pick 信息随 per[]', () => {
    expect(SRC).toContain('const hydroDropSpecs: {');
    expect(SRC).toContain("type: 'hydrology_droplet_batch',");
    expect(SRC).toContain('per: hydroDropSpecs.map((d) => d.info),');
    expect(SRC).toContain('batch.setColorAt(i, c.setHex(d.color));');
  });

  it('锁2：循环里不再每颗 new SphereGeometry/Mesh（反证）', () => {
    // 用"水文水滴专属"的锚点切片（`for (let k = 0; k < count; k++)` 在风场那边也有同名循环）
    const i = SRC.indexOf('大写 B1163：放大 1.6×') >= 0 ? SRC.indexOf('大写 B1163：放大 1.6×') : SRC.indexOf('// B1163：放大 1.6×');
    const j = SRC.indexOf('hydroDropSpecs.push({', i);
    const body = SRC.slice(i, j);
    expect(i).toBeGreaterThan(0);
    expect(body).not.toContain('new THREE.SphereGeometry(');
    expect(body).not.toContain('new THREE.Mesh(');
  });

  it('锁3：实例矩阵带缩放（半径差由 scale 表达），平移仍用原位置', () => {
    expect(SRC).toContain('m4.makeScale(d.scale, d.scale, d.scale);');
    expect(SRC).toContain('m4.setPosition(p.x, p.y, p.z);');
  });

  it('锁4：拾取按 instanceId 还原成原 userData 形状（面板字段不变）', () => {
    expect(SRC).toContain('const one = typeof hit.instanceId === \'number\' ? per[hit.instanceId] : undefined;');
    expect(SRC).toContain("return { type: 'hydrology', data: { type: 'hydrology_droplet', ...one } };");
  });
});
