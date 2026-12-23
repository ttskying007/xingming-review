/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3290 锁：2D 地图人工地物图层（塔类/铁路/高建筑）——B3286 可见性残留收口
 *
 * 背景：B3286 把人工地物接入了判定与清单，但 2D 主图仍只有道路/水系——用户在图上
 *   「看不到塔/铁路/高建筑」即以为没识别（用户需求②的感知侧）。
 * 本批：TerrainMap 新增三个图层组（铁路=深色虚线 / 塔类=按类型着色圆标 / 高建筑=方形小标），
 *   与 3D 同源（同一 details 数据）；图例开关（LAYER_CONFIGS）与工具栏 LAYER_GROUPS 同名契约；
 *   高度一律标注来源（实测/推算/估值）。
 * 红线：不引入新数据源；不改变既有图层渲染（道路/水系零改动）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(__dirname, '../../', p), 'utf-8');

describe('B3290 2D 人工地物图层', () => {
  it('锁1：TerrainMap 新增三图层 props + 共用绘制函数 + 两条渲染路径', () => {
    const tm = read('src/components/visualizations/TerrainMap.tsx');
    expect(tm).toContain('B3290：人工地物 2D 图层');
    expect(tm).toContain('osmTowersList?:');
    expect(tm).toContain('osmRailwaysList?:');
    expect(tm).toContain('osmBuildingsList?:');
    expect(tm).toContain('function drawManmadeLayers(');
    // 主构建 + 增量路径共用同一实现（防双实现漂移）
    expect(tm.match(/drawManmadeLayers\(L, getGroup, \{/g)?.length).toBe(2);
    // B5645 起四层改 `layerChangedAll([...])`（修 `||` 短路丢指纹）；B5648 同步本锁
    expect(tm).toContain("['铁路', { osmRailwaysList }]");
    expect(tm).toContain('layerChangedAll([');
  });

  it('锁2：图层组名与图例/工具栏同名契约（铁路/塔类/高建筑）', () => {
    const tm = read('src/components/visualizations/TerrainMap.tsx');
    expect(tm).toContain("getGroup('铁路')");
    expect(tm).toContain("getGroup('塔类')");
    expect(tm).toContain("getGroup('高建筑')");
    const cfg = read('src/components/visualizations/terrain_map/terrain_map_config.ts');
    for (const k of ['铁路', '塔类', '高建筑']) expect(cfg).toContain(`{ key: '${k}'`);
    const tb = read('src/components/panels/yin/YinToolbar.tsx');
    for (const k of ['铁路', '塔类', '高建筑']) expect(tb).toContain(`{ key: '${k}'`);
  });

  it('锁3：高度来源诚实标注（实测/推算/估值）+ 未标注兜底', () => {
    const tm = read('src/components/visualizations/TerrainMap.tsx');
    expect(tm).toContain("const s = src === 'osm_height' || src === 'osm_generator_height' ? '实测'");
    expect(tm).toContain("src === 'osm_levels_estimate' ? '推算' : '估值'");
    // B5510：`h == null` 放行 NaN ⇒ 改 isFinite（高度未标注的兜底语义不变）
    expect(tm).toContain("if (!Number.isFinite(Number(h))) return '高度未标注';");
  });

  it('锁4：数据流锚——YinMapView 从 details 透传三类人工地物至 2D 图', () => {
    const mv = read('src/components/panels/yin/YinMapView.tsx');
    expect(mv).toContain('osmTowersList={mainResult?.details?.osmTowers');
    expect(mv).toContain('osmRailwaysList={mainResult?.details?.osmRailways');
    expect(mv).toContain('osmBuildingsList={mainResult?.details?.osmBuildings');
    // 3D 场景不受影响（仍走 osmStructures）
    expect(mv).toContain('osmStructures={{');
  });

  it('锁5：默认开（图层可见性列表含三项且默认 true）', () => {
    const panel = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain("'铁路', '塔类', '高建筑'");
    // B3302 演进：列表新增影像三图层，默认开阈值 15→18
    expect(panel).toContain('i < 18');
  });

  it('锁6：三类要素渲染特征（铁路虚线/塔类着色/建筑方标）', () => {
    const tm = read('src/components/visualizations/TerrainMap.tsx');
    expect(tm).toContain("dashArray: '6,3'");       // 铁路虚线（与公路 '10,4' 区分）
    expect(tm).toContain("const color = tw.towerType === 'wind_generator' ? '#22d3ee'"); // 风塔青
    expect(tm).toContain('border:1.5px solid #f472b6'); // 高建筑粉方标
  });
});
