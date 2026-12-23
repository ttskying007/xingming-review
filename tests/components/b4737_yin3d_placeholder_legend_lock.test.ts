/**
 * B4737 —— 3D 图例补占位标记（龙格未定 / 朝案未检出），与 2D B4736 对齐。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCENE = 'src/components/visualizations/YinTerrain3DScene.tsx';

describe('B4737 3D 占位图例', () => {
  it('① 图例含两条占位且颜色与引擎绘制侧一致（0x94a3b8 / 0x9c27b0）', () => {
    const s = fs.readFileSync(SCENE, 'utf8');
    expect(s).toContain('B4737');
    expect(s).toContain('龙格未定');
    expect(s).toContain('朝案未检出');
    expect(s).toContain('border-[#94a3b8]');
    expect(s).toContain('border-[#9c27b0]');
  });

  it('② 引擎侧颜色确实是这两个值（防图例与绘制漂移）', () => {
    const e = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    expect(e).toContain('0x94a3b8');
    expect(e).toContain('0x9c27b0');
  });
});
