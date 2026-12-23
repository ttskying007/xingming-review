/**
 * B1050 永久测试：DEM 山脊/山谷骨架线 **3D 接线锁**（寻龙精准复刻）
 *
 * 锁定：引擎类型/图层注册/构建方法 + 场景计算与传参 + 开关默认态 + 大网格保护 + advisory-only。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');

describe('B1050 山脊山谷 3D 接线', () => {
  it('3D 引擎：YinLayerType / initLayers / 配置归一 / buildRidgeValley 全链在位', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    expect(eng).toContain("| 'ridgeValley' // B1050");
    expect(eng).toContain("'ridgeValley',");
    expect(eng).toContain('ridgeValleyLines?: { ridges: RidgeValleyLine[]; valleys: RidgeValleyLine[] } | null;');
    expect(eng).toContain('ridgeValleyLines: config.ridgeValleyLines ?? null as any,');
    expect(eng).toContain('this.buildRidgeValley();');
    expect(eng).toContain('private buildRidgeValley(): void {');
    // 脊线金色 / 谷线青色（与设计系统金主色一致）
    expect(eng).toContain('0xd97706');
    expect(eng).toContain("this.layers.get('ridgeValley')!");
  });

  it('场景：骨架计算（大网格保护）+ 引擎传参 + 开关默认开', () => {
    const scene = read('src/components/visualizations/YinTerrain3DScene.tsx');
    expect(scene).toContain("import { extractRidgeValleyLines } from '../../engine/fengshui/yin/ridge_valley_lines';");
    expect(scene).toContain('extractRidgeValleyLines(dem, { maxLines: 14 })');
    expect(scene).toContain('cells > 250000'); // 与水文同一大网格保护
    expect(scene).toContain('ridgeValleyLines: ridgeValleyLines ?? null,');
    expect(scene).toContain('ridgeValley: true,');
    expect(scene).toContain("{ id: 'ridgeValley', label: '山脊山谷(DEM地形骨架·龙脉对偶)', icon: '⛰️' },");
  });

  it('红线：图层 userData 仅显示元数据，无评分字段', () => {
    const eng = read('src/engine/fengshui/yin/yin_terrain_3d_engine.ts');
    const i = eng.indexOf('private buildRidgeValley(): void {');
    const j = eng.indexOf('private buildDepressions', i);
    const seg = eng.slice(i, j);
    expect(seg).toContain("buildRibbon(ridge, strong ? 0xd97706 : 0xb45309");
    expect(seg).toContain("buildRibbon(valley, strong ? 0x22d3ee : 0x0e7490");
    expect(seg).not.toMatch(/\bscore\b|\bweights\b/);
  });
});
