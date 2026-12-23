/**
 * B1156 永久测试：本地无人机正射影像导入通道（B1150 诚实边界收口首版）
 *
 * 锁定：① EPSG:4326 解析 + 降采样读（readRasters width/height）+ 实测 mPerPx/degraded 诚实标注；
 * ② EPSG:3857 反解为 4326（Mercator y→lat）；③ UTM 诚实拒绝并提示导出 4326；
 * ④ 引擎短路接入（buildSatelliteTexture customOrtho 短路 + applyOrthoTexture 运行时应用）。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';

const readRastersSpy = vi.hoisted(() => vi.fn());

vi.mock('geotiff', () => ({
  fromArrayBuffer: vi.fn(async () => ({
    getImage: async () => ({
      getBoundingBox: () => (globalThis as unknown as { __orthoEpsg?: number }).__orthoEpsg === 3857
        ? [12684000, 2565000, 12800000, 2610000]
        : [113.95, 22.55, 114.05, 22.65],
      getGeoKeys: () => (globalThis as unknown as { __orthoEpsg?: number }).__orthoEpsg === 3857
        ? { ProjectedCSTypeGeoKey: 3857 }
        : (globalThis as unknown as { __orthoEpsg?: number }).__orthoEpsg === 32650
          ? { ProjectedCSTypeGeoKey: 32650 }
          : { GeographicTypeGeoKey: 4326 },
      getWidth: () => 8192,
      getHeight: () => 4096,
      getSamplesPerPixel: () => 3,
      readRasters: readRastersSpy,
    }),
  })),
}));

import { parseOrthoGeoTiff, ORTHO_MAX_PX } from '../../src/engine/fengshui/yin/ortho_texture';

beforeEach(() => {
  (globalThis as unknown as { __orthoEpsg?: number }).__orthoEpsg = 4326;
  readRastersSpy.mockReset().mockImplementation(async (opts: { width: number; height: number }) => {
    const n = opts.width * opts.height;
    return [new Uint8Array(n).fill(120), new Uint8Array(n).fill(130), new Uint8Array(n).fill(140)];
  });
});

describe('B1156 正射 GeoTIFF 解析', () => {
  it('① 4326 解析：降采样读 ≤4096²，mPerPx 实测与 degraded 诚实标注', async () => {
    const ortho = await parseOrthoGeoTiff(new ArrayBuffer(8));
    expect(ortho.bbox).toEqual([113.95, 22.55, 114.05, 22.65]);
    expect(ortho.sourceSrs).toBe('EPSG:4326');
    expect(ortho.width).toBe(ORTHO_MAX_PX);
    expect(ortho.height).toBe(2048);
    // 库侧收到的降采样读参数（内部选金字塔层级）
    expect(readRastersSpy).toHaveBeenCalledWith(expect.objectContaining({ width: 4096, height: 2048, samples: [0, 1, 2] }));
    // 实测口径：纬向 0.1°×110540m/2048px ≈ 5.397 m/px（取两向较大者）
    expect(ortho.mPerPx).toBeGreaterThan(5.0);
    expect(ortho.mPerPx).toBeLessThan(5.8);
    expect(ortho.degraded).toBe(true);
  });

  it('② 3857 反解：lng 线性 + lat Mercator 逆变换，bbox 落在 4326 值域', async () => {
    (globalThis as unknown as { __orthoEpsg?: number }).__orthoEpsg = 3857;
    const ortho = await parseOrthoGeoTiff(new ArrayBuffer(8));
    expect(ortho.sourceSrs).toBe('EPSG:3857');
    // 4326 值域
    for (const v of ortho.bbox) {
      expect(Math.abs(v)).toBeLessThanOrEqual(180);
    }
    // lat 单调：minLat < maxLat，且 22-23° 附近
    expect(ortho.bbox[1]).toBeLessThan(ortho.bbox[3]);
    expect(ortho.bbox[1]).toBeGreaterThan(20);
    expect(ortho.bbox[3]).toBeLessThan(26);
  });

  it('③ UTM（32650）诚实拒绝并提示导出 4326', async () => {
    (globalThis as unknown as { __orthoEpsg?: number }).__orthoEpsg = 32650;
    await expect(parseOrthoGeoTiff(new ArrayBuffer(8))).rejects.toThrow('EPSG:32650');
    await expect(parseOrthoGeoTiff(new ArrayBuffer(8))).rejects.toThrow('导出为 EPSG:4326');
  });

  it('④ 引擎接入锁：customOrtho 短路 + applyOrthoTexture + config 透传', async () => {
    const src = readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    // 短路：customOrtho 存在时不走卫星瓦片链
    expect(src).toContain('if (this.config.customOrtho) {');
    expect(src).toContain('orthoRgbaToCanvas(this.config.customOrtho)');
    // 运行时应用：替换材质 map + 释放旧纹理 + 返回实测 mPerPx
    expect(src).toContain('async applyOrthoTexture(ortho: OrthoImage): Promise<number>');
    expect(src).toContain('this.satTex?.dispose()');
    // config 透传（构造器归一化）
    expect(src).toContain('customOrtho: config.customOrtho ??');
  });
});
