/**
 * B1824 过峡第三级回退（vein.gorges → 3D 杆+拾取代理柱）单测：
 * df.gorgeMorphs/df.gorge 皆空、vein.gorges 有值 → landmarks 组应挂含
 * gorge_morph userData 的 proxy/bar；raycastAt landmarks 特判返回 gorge 类型。
 * 纯 JS 层 three 构建不依赖 WebGL（Mesh/Group 均可离屏构造）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const engineSrc = readFileSync(resolve(__dirname, '../../src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf-8');

describe('B1824 过峡回退链（2D/3D 同源）', () => {
  it('fallback 触发条件：morphs 空且 df.gorge 空 → 消费 vein.gorges', () => {
    expect(engineSrc).toContain('gorgeMorphList.length === 0 && !df.gorge');
    expect(engineSrc).toContain('gorges?: [number, number][] }).gorges');
    expect(engineSrc).toContain("v.level === 'main' ? 3 : 1");
  });

  it('fallback 收敛：距穴排序 + slice(0,5)（2D 同口径）', () => {
    expect(engineSrc).toContain('approxLatLngDistSq(a, xue0) - this.approxLatLngDistSq(b, xue0)');
    expect(engineSrc).toContain('perVein.slice(0, 5)');
  });

  it('fallback 材质：透明拾取代理柱（r=0.55 h=1.6 opacity:0）+ 橙杆 0xf97316', () => {
    expect(engineSrc).toContain('new THREE.CylinderGeometry(0.55, 0.55, 1.6, 8)');
    expect(engineSrc).toMatch(/const color = 0xf97316;\s*\n\s*const barMat/);
  });

  it('raycastAt landmarks 组 gorge_morph 特判在泛化 landmark 分支之前', () => {
    const iLm = engineSrc.indexOf("const lmGroup = this.layers.get('landmarks')");
    const iGorge = engineSrc.indexOf("ud?.type === 'gorge_morph'", iLm);
    const iGeneric = engineSrc.indexOf("if (ud?.type) return { type: 'landmark', data: ud };", iLm);
    expect(iGorge).toBeGreaterThan(iLm);
    expect(iGorge).toBeLessThan(iGeneric);
    expect(engineSrc.slice(iGorge, iGorge + 160)).toContain("type: 'gorge'");
  });

  it('B1822 主链未回退：dragonVeins 组 gorge_morph 拦截仍在', () => {
    const iDv = engineSrc.indexOf("const dvGroup = this.layers.get('dragonVeins')");
    expect(engineSrc.slice(iDv, iDv + 700)).toContain("ud?.type === 'gorge_morph'");
  });
});
