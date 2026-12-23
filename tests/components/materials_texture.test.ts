/**
 * materials_texture — P1-6 程序化纹理库 + 材质模式隔离测试
 * （node 环境无 DOM：stub document.createElement('canvas') + Proxy ctx）
 */
// @ts-ignore
import * as THREE from 'three';
import { describe, it, expect, beforeEach } from 'vitest';

// ── node 环境 canvas stub（在 import 业务模块前安装）──
const noop = () => {};
const fakeCtx: any = new Proxy({}, {
  get: (_t, k) => (k === 'canvas' ? fakeCanvas : noop),
  set: (t, k, v) => { (t as any)[k] = v; return true; },
});
let fakeCanvas: any;
beforeEach(() => {
  fakeCanvas = {
    width: 128,
    height: 128,
    naturalWidth: 128,
    naturalHeight: 128,
    style: {},
    addEventListener: noop,
    removeEventListener: noop,
    getContext: () => fakeCtx,
  };
  (globalThis as any).document = {
    createElement: () => fakeCanvas,
  };
});

// 业务模块（依赖 globalThis.document 延迟调用，import 时无副作用）
const { createProceduralTexture, disposeProceduralTextures, PROCEDURAL_TEXTURE_OPTIONS } =
  await import('../../src/components/visualizations/materials/procedural_textures');
const {
  getSceneTextureMode, setSceneTextureMode, getFloorMaterial, getWallMaterial,
  getFurnitureMaterial, disposeSharedFsMaterials,
} = await import('../../src/components/visualizations/materials/fengshui_materials');

describe('procedural_textures 程序化纹理库', () => {
  it('选项表含纯色+5 种材质共 6 档', () => {
    expect(PROCEDURAL_TEXTURE_OPTIONS.map(o => o.id)).toEqual(
      ['none', 'wood', 'brick', 'marble', 'stone', 'tile'],
    );
  });

  it('已知 kind 返回 CanvasTexture 且 RepeatWrapping 环绕', () => {
    const tex = createProceduralTexture('wood', 2, 3);
    expect(tex).not.toBeNull();
    expect(tex!.wrapS).toBe(THREE.RepeatWrapping);
    expect(tex!.wrapT).toBe(THREE.RepeatWrapping);
    expect(tex!.repeat.x).toBe(2);
    expect(tex!.repeat.y).toBe(3);
    expect(tex!.colorSpace).toBe(THREE.SRGBColorSpace);
  });

  it('未知 kind 返回 null（调用方保持纯色）', () => {
    expect(createProceduralTexture('unknown')).toBeNull();
  });

  it('同 kind+repeat 复用缓存实例', () => {
    const a = createProceduralTexture('brick');
    const b = createProceduralTexture('brick');
    expect(a).toBe(b);
    // 不同 repeat 是不同实例
    expect(createProceduralTexture('brick', 2, 2)).not.toBe(a);
  });

  it('dispose 后重新生成新实例', () => {
    const a = createProceduralTexture('tile');
    disposeProceduralTextures();
    const b = createProceduralTexture('tile');
    expect(a).not.toBe(b);
  });
});

describe('fengshui_materials 纹理模式隔离', () => {
  beforeEach(() => {
    setSceneTextureMode('none');
  });

  it('初始模式为 none（纯色科技风）', () => {
    expect(getSceneTextureMode()).toBe('none');
  });

  it('纹理模式切换后结构材质换实例（缓存 key 隔离）', () => {
    const noneFloor = getFloorMaterial();
    setSceneTextureMode('wood');
    const woodFloor = getFloorMaterial();
    expect(woodFloor).not.toBe(noneFloor);
    expect(woodFloor.map).not.toBeNull(); // 纹理已挂载
    // 同一模式下墙体缓存复用（同实例）
    const wallA = getWallMaterial();
    expect(getWallMaterial()).toBe(wallA);
  });

  it('家具实体贴纹理、半透明类（鱼缸）不贴', () => {
    setSceneTextureMode('brick');
    const bed = getFurnitureMaterial('bed');
    expect(bed.map).not.toBeNull();
    const aquarium = getFurnitureMaterial('aquarium');
    expect(aquarium.map).toBeNull();
  });

  it('切回 none 恢复纯色实例', () => {
    const noneFloor = getFloorMaterial();
    setSceneTextureMode('marble');
    getFloorMaterial();
    setSceneTextureMode('none');
    expect(getFloorMaterial()).toBe(noneFloor);
  });

  it('xray 墙体不受纹理影响（透视线框保持纯色）', () => {
    setSceneTextureMode('stone');
    expect(getWallMaterial(true).map).toBeNull();
  });

  afterAll(() => {
    disposeSharedFsMaterials();
  });
});
