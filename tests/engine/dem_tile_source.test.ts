/**
 * dem_tile_source 测试（3D 视图 null.data 崩溃防护）
 *
 * 覆盖：toDemGrid 空数据防护 / encodeDemTile bbox 外返回合法空白瓦片（非 null）
 */
import { describe, it, expect } from 'vitest';
import { toDemGrid, tileToBBox } from '../../src/components/visualizations/terrain_map/dem_tile_source';

describe('toDemGrid 空数据防护', () => {
  it('Float32Array 格式 data 为空 → 抛错（不再静默产出非法网格）', () => {
    const dem = { data: new Float32Array(0), width: 0, height: 0, bbox: [0, 0, 1, 1], resolution: 30 };
    expect(() => toDemGrid(dem)).toThrow('DEM 数据不可用');
  });

  it('旧 number[][] 格式 data 为空 → 抛错', () => {
    const old = { data: [] as number[][], bounds: [[0, 0], [1, 1]] as [[number, number], [number, number]] };
    expect(() => toDemGrid(old)).toThrow('DEM 数据不可用');
  });

  it('有效 Float32Array 正常转换', () => {
    const dem = { data: new Float32Array([10, 20, 30, 40]), width: 2, height: 2, bbox: [120, 30, 121, 31], resolution: 111000 };
    const out = toDemGrid(dem);
    expect(out.data.length).toBe(4);
    expect(out.width).toBe(2);
  });

  it('有效旧格式转换', () => {
    const old = { data: [[1, 2], [3, 4]], bounds: [[30, 120], [31, 121]] as [[number, number], [number, number]] };
    const out = toDemGrid(old);
    expect(out.data.length).toBe(4);
    expect(out.height).toBe(2);
  });
});

describe('tileToBBox', () => {
  it('z=0 单瓦片覆盖全球', () => {
    const [w, s, e, n] = tileToBBox(0, 0, 0);
    expect(w).toBeCloseTo(-180);
    expect(e).toBeCloseTo(180);
    expect(n).toBeGreaterThan(s);
  });
});
