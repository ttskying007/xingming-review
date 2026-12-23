/**
 * B4513 —— 高建筑（`details.osmBuildings`）**3D 里一块都没画**
 *
 * 用户反馈「3D 元素不完整」的第二块：人工地物只在 2D 清单里（"🏢 高建筑 N 条"），
 * 而它正是"逼压/尖射"判据来源（B3286）。3D 里一根柱子都没有。
 *
 * 判据：①引擎有 `osmBuildings` 配置 + 计数 `osmBuildingsIn/Drawn`；
 * ②`computeSubEmpty` 认「有输入却 0 盒体」；③场景与面板把 `details.osmBuildings` 透传；
 * ④反证：盒子用 `InstancedMesh`（draw call 1），且高度缺省不假装精确（夹在 2–120m×0.6）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { computeSubEmpty } from '../../src/engine/fengshui/yin/yin_terrain_3d_engine';

const ENG = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');
const MAP = fs.readFileSync('src/components/panels/yin/YinMapView.tsx', 'utf8');

describe('B4513 3D 高建筑盒体', () => {
  it('① 引擎：配置 + 计数 + 合批', () => {
    expect(ENG).toContain('osmBuildings?: Array<{ name?: string; height?: number | null;');
    expect(ENG).toContain('this.layerCounters.osmBuildingsIn = buildingsAll.length');
    expect(ENG).toContain('this.layerCounters.osmBuildingsDrawn = bldSpecs.length');
    expect(ENG).toContain("type: 'osm_building_batch'");
    expect(ENG).toContain('new THREE.InstancedMesh(geo, mat, bldSpecs.length)');
    // 高度缺省不许假装精确：有值用值，缺省 20m，并夹在合理区间
    expect(ENG).toContain('typeof b.height === \'number\'');
    expect(ENG).toContain('Math.min(120, hMeters)');
  });

  it('② computeSubEmpty：有输入无盒体要报；输入 0 不报（反证）', () => {
    expect(computeSubEmpty({ osmBuildingsIn: 17, osmBuildingsDrawn: 0 })).toContain('roads.buildings');
    expect(computeSubEmpty({ osmBuildingsIn: 17, osmBuildingsDrawn: 17 })).not.toContain('roads.buildings');
    expect(computeSubEmpty({})).not.toContain('roads.buildings');
  });

  it('③ 透传：YinMapView → YinTerrain3DScene → 引擎', () => {
    expect(MAP).toContain('osmBuildings={mainResult?.details?.osmBuildings');
    expect(SCENE).toContain('osmBuildings?: Array<');
    expect(SCENE).toMatch(/osmBuildings,\s+\/\/ B4513/);
  });
});
