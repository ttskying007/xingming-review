/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3302 锁：影像识别结果 2D 地图叠加（建筑框/道路线段/水缘点）
 *
 * 用户长期反馈「看不到系统识别到了什么」——B3294-B3301 的影像能力此前只进 JSON 结果，
 * 本批把识别结果**画到 2D 地图**：建筑外接框（粉）、道路主轴线段（橙黄）、最近水缘点（青），
 * 像素坐标经服务端 `coverageBbox` 线性换算为经纬度。
 * 红线：纯可视化叠加，不改任何判据与评分；图层默认开、可单独关闭。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (p: string) => readFileSync(join(__dirname, '../../', p), 'utf-8');

describe('B3302 影像结果 2D 叠加', () => {
  it('锁1：服务端返回 coverageBbox（像素→经纬度换算必需）', () => {
    const route = read('server/routes/dem_proxy.ts');
    expect(route).toContain('B3302：拼贴覆盖范围（经纬度）');
    expect(route).toContain('coverageBbox:');
    expect(route).toContain('const latOf = (yt2: number) =>');
    const client = read('src/engine/fengshui/yin/imagery_client.ts');
    expect(client).toContain('coverageBbox?: [number, number, number, number];');
  });

  it('锁2：TerrainMap 绘制三图层 + 坐标换算（row0=北）', () => {
    const tm = read('src/components/visualizations/TerrainMap.tsx');
    expect(tm).toContain('B3302：影像识别结果 2D 叠加');
    expect(tm).toContain("getGroup('影像建筑')");
    expect(tm).toContain("getGroup('影像道路')");
    expect(tm).toContain("getGroup('影像水缘')");
    expect(tm).toContain('const toLat = (py: number) => n - (py / mosaic.height) * (n - s);');
    expect(tm).toContain("const toLng = (px: number) => w + (px / mosaic.width) * (e - w);");
    // 方位角换算（0=北顺时针）
    expect(tm).toContain('const rad = (seg.bearingDeg * Math.PI) / 180;');
    expect(tm).toContain('if (imageryResult) drawImageryOverlay(L, getGroup, imageryResult);');
  });

  it('锁3：数据流贯通——分析结果留 state → 面板 → 地图 view → TerrainMap', () => {
    const hook = read('src/components/panels/yin/useYinAnalysis.ts');
    expect(hook).toContain('B3302：影像结果（2D 叠加用）');
    expect(hook).toContain('setImageryResult(');
    const panel = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain('imageryResult,');
    expect(panel).toContain('imageryResult={imageryResult}');
    const mv = read('src/components/panels/yin/YinMapView.tsx');
    expect(mv).toContain('imageryResult?: import(');
    expect(mv).toContain('imageryResult={imageryResult}');
  });

  it('锁4：图层开关契约——图例/工具栏同名且默认开', () => {
    const cfg = read('src/components/visualizations/terrain_map/terrain_map_config.ts');
    for (const k of ['影像建筑', '影像道路', '影像水缘']) expect(cfg).toContain(`{ key: '${k}'`);
    const tb = read('src/components/panels/yin/YinToolbar.tsx');
    for (const k of ['影像建筑', '影像道路', '影像水缘']) expect(tb).toContain(`{ key: '${k}'`);
    const panel = read('src/components/panels/FengshuiYinPanel.tsx');
    expect(panel).toContain("'影像建筑', '影像道路', '影像水缘'");
    expect(panel).toContain('i < 18');
  });

  it('锁5：红线——纯叠加不改判据（无评分/阈值改写）', () => {
    const tm = read('src/components/visualizations/TerrainMap.tsx');
    const seg = tm.slice(tm.indexOf('function drawImageryOverlay'), tm.indexOf('export default function TerrainMap'));
    expect(seg).not.toContain('score');
    expect(seg).not.toContain('threshold');
    expect(seg).toContain('interactive: false');
  });
});
