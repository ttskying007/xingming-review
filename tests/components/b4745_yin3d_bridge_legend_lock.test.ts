/**
 * B4745 —— 3D 画了 OSM 桥梁却"图例里没有"（三件套最后一件）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

describe('B4745 3D 桥梁图例', () => {
  it('① 图例有桥梁条目，颜色与引擎同值（0x00bfff）', () => {
    const s = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
    expect(s).toContain('桥梁(截气/渡水)');
    expect(s).toContain('bg-[#00bfff]');
    const e = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(e).toContain('color: 0x00bfff');
  });

  it('② 引擎确实在画桥（计数器存在，不是死层）', () => {
    const e = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(e).toContain('layerCounters.osmBridgesDrawn');
  });
});
