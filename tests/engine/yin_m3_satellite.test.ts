/**
 * M3-T3.1 卫星指数栅格（satellite_index.ts）红阶段测试
 *
 * 覆盖（spec §4.2 / §5.1 F7）：
 *  - NDWI/NDVI 纯函数指数计算（水体/植被判定、除零防护）
 *  - fetchSatelliteIndex 真实源请求：4xx/网络异常静默 null 降级且不重试
 *  - fetchSatelliteIndex 成功路径：mock GeoTIFF 波段 → 栅格结构断言
 *
 * 数据源可行性无保证（社区 WMS/WMTS），4xx 静默 null 不重试防拖慢。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  computeIndexValue,
  computeSatelliteIndex,
  fetchSatelliteIndex,
  clearSatelliteIndexCacheForTests,
  resetSatelliteSourceHealthForTest,
  type SatelliteIndexResult,
} from '../../src/engine/fengshui/yin/satellite_index';

// ═══════════════════════════════════════
// 测试辅助：构造最小单波段 float32 GeoTIFF（小端，无压缩）
// ═══════════════════════════════════════

/** 构造单波段 float32 little-endian GeoTIFF 字节（2D 行主序） */
function makeFloatGeoTiff(width: number, height: number, data: number[]): ArrayBuffer {
  const stripBytes = width * height * 4;
  const numEntries = 11;
  const ifdOffset = 8;
  const dataOffset = ifdOffset + 2 + numEntries * 12 + 4;
  const buf = new ArrayBuffer(dataOffset + stripBytes);
  const v = new DataView(buf);
  const u8 = new Uint8Array(buf);
  u8[0] = 0x49; u8[1] = 0x49;            // "II" 小端
  v.setUint16(2, 42, true);               // TIFF 魔数
  v.setUint32(4, ifdOffset, true);        // IFD 偏移
  v.setUint16(ifdOffset, numEntries, true);
  const entries: Array<[number, number, number, number]> = [
    [256, 3, 1, width],       // ImageWidth (SHORT)
    [257, 3, 1, height],      // ImageLength (SHORT)
    [258, 3, 1, 32],          // BitsPerSample
    [259, 3, 1, 1],           // Compression = none
    [262, 3, 1, 1],           // Photometric = BlackIsZero
    [273, 4, 1, dataOffset],  // StripOffsets (LONG)
    [277, 3, 1, 1],           // SamplesPerPixel
    [278, 3, 1, height],      // RowsPerStrip
    [279, 4, 1, stripBytes],  // StripByteCounts (LONG)
    [284, 3, 1, 1],           // PlanarConfiguration
    [339, 3, 1, 3],           // SampleFormat = IEEEFP (float)
  ];
  let off = ifdOffset + 2;
  for (const [tag, type, count, val] of entries) {
    v.setUint16(off, tag, true);
    v.setUint16(off + 2, type, true);
    v.setUint32(off + 4, count, true);
    v.setUint32(off + 8, val, true);
    off += 12;
  }
  v.setUint32(off, 0, true); // next IFD = 0
  data.forEach((x, i) => v.setFloat32(dataOffset + i * 4, x, true));
  return buf;
}

// ═══════════════════════════════════════
// T3.1a 纯函数指数计算
// ═══════════════════════════════════════

describe('computeIndexValue（NDWI/NDVI 纯函数）', () => {
  it('NDWI：水体（green > nir）为正，非水体为负', () => {
    // NDWI = (G - NIR) / (G + NIR)
    expect(computeIndexValue(0.5, 0.1, null, 'ndwi')).toBeCloseTo(0.667, 3);
    expect(computeIndexValue(0.1, 0.5, null, 'ndwi')).toBeCloseTo(-0.667, 3);
    expect(computeIndexValue(0.3, 0.3, null, 'ndwi')).toBe(0);
  });

  it('NDVI：植被（nir > red）为正，裸土为负', () => {
    // NDVI = (NIR - R) / (NIR + R)
    expect(computeIndexValue(0.1, 0.6, 0.1, 'ndvi')).toBeCloseTo(0.714, 3);
    expect(computeIndexValue(0.1, 0.2, 0.6, 'ndvi')).toBeCloseTo(-0.5, 3);
  });

  it('除零防护：分母为 0 返回 NaN 而非 Infinity', () => {
    expect(computeIndexValue(0, 0, null, 'ndwi')).toBeNaN();
    expect(computeIndexValue(0, 0, 0, 'ndvi')).toBeNaN();
  });
});

describe('computeSatelliteIndex（栅格指数计算）', () => {
  it('逐点计算 NDWI 栅格（2×2）', () => {
    const green = Float32Array.from([0.5, 0.1, 0.4, 0.05]);
    const nir = Float32Array.from([0.1, 0.5, 0.15, 0.45]);
    const grid = computeSatelliteIndex(green, nir, null, 'ndwi');
    expect(grid.length).toBe(4);
    expect(grid[0]).toBeCloseTo((0.5 - 0.1) / (0.5 + 0.1), 5);
    expect(grid[1]).toBeCloseTo((0.1 - 0.5) / (0.1 + 0.5), 5);
    expect(grid[2]).toBeCloseTo((0.4 - 0.15) / (0.4 + 0.15), 5);
    expect(grid[3]).toBeCloseTo((0.05 - 0.45) / (0.05 + 0.45), 5);
  });

  it('输入 NaN 保持为 NaN（无效像元不参与统计）', () => {
    const green = Float32Array.from([0.5, NaN]);
    const nir = Float32Array.from([0.1, 0.5]);
    const grid = computeSatelliteIndex(green, nir, null, 'ndwi');
    expect(grid[0]).toBeCloseTo(0.667, 3);
    expect(grid[1]).toBeNaN();
  });
});

// ═══════════════════════════════════════
// T3.1b fetchSatelliteIndex 降级与成功路径
// ═══════════════════════════════════════

const BBOX: [number, number, number, number] = [116.0, 39.0, 116.05, 39.05];

describe('fetchSatelliteIndex（真实源 + 降级）', () => {
  // B3769：卫星指数有**源级冷却**（连续失败 2 次 → 30 分钟不出站）——模块级状态必须逐用例清，
  // 否则"失败路径"用例跑在前会把后面的"成功路径"用例直接短路（实测 3 条用例因此红）
  beforeEach(() => { vi.stubGlobal('fetch', vi.fn()); clearSatelliteIndexCacheForTests(); resetSatelliteSourceHealthForTest(); });
  afterEach(() => { vi.unstubAllGlobals(); clearSatelliteIndexCacheForTests(); resetSatelliteSourceHealthForTest(); });

  it('4xx 响应静默返回 null 且不重试（每波段恰好一次请求）', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchSatelliteIndex(BBOX, 'ndwi');
    expect(r).toBeNull();
    // B2533 演进（B2526 双路径）→ B2848 再演进：移除直连兜底（红线 6，服务端为地理出站
    // 唯一通道；代理 404/502 → null 静默降级）——每波段恰 1 次请求，NDWI green+nir → 恰 2 次。
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('网络异常（fetch reject）静默返回 null', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const r = await fetchSatelliteIndex(BBOX, 'ndvi');
    expect(r).toBeNull();
  });

  it('成功路径：mock GeoTIFF 波段 → NDWI 栅格结构完整', async () => {
    const greenTiff = makeFloatGeoTiff(2, 2, [0.5, 0.1, 0.4, 0.05]);
    const nirTiff = makeFloatGeoTiff(2, 2, [0.1, 0.5, 0.15, 0.45]);
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => {
      const s = String(url);
      const buf = s.includes('green') ? greenTiff : nirTiff;
      return { ok: true, arrayBuffer: async () => buf };
    }));
    const r = await fetchSatelliteIndex(BBOX, 'ndwi');
    expect(r).not.toBeNull();
    expect(r!.cols).toBe(2);
    expect(r!.rows).toBe(2);
    expect(r!.bounds[0]).toBe(BBOX[0]);
    expect(r!.grid[0]).toBeCloseTo((0.5 - 0.1) / (0.5 + 0.1), 5);
    expect(r!.min).toBeCloseTo((0.05 - 0.45) / (0.05 + 0.45), 3); // -0.8（grid[3]）
    expect(r!.max).toBeCloseTo(0.667, 3);
    expect(r!.validCount).toBe(4);
  });

  it('成功路径：NDVI 三波段（green+nir+red）', async () => {
    const greenTiff = makeFloatGeoTiff(2, 1, [0.1, 0.2]);
    const nirTiff = makeFloatGeoTiff(2, 1, [0.6, 0.2]);
    const redTiff = makeFloatGeoTiff(2, 1, [0.1, 0.6]);
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => {
      const s = String(url);
      const buf = s.includes('green') ? greenTiff : s.includes('nir') ? nirTiff : redTiff;
      return { ok: true, arrayBuffer: async () => buf };
    }));
    const r = await fetchSatelliteIndex(BBOX, 'ndvi');
    expect(r).not.toBeNull();
    expect(r!.grid[0]).toBeCloseTo((0.6 - 0.1) / (0.6 + 0.1), 5);
    expect(r!.grid[1]).toBeCloseTo((0.2 - 0.6) / (0.2 + 0.6), 5);
    expect(r!.min).toBeLessThan(0); // 一处裸土为负
  });

  it('任一波段失败 → 整体 null（不返回半成品）', async () => {
    const greenTiff = makeFloatGeoTiff(2, 2, [0.5, 0.1, 0.4, 0.05]);
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async (url: string) => {
      const s = String(url);
      if (s.includes('nir')) return { ok: false, status: 500 };
      return { ok: true, arrayBuffer: async () => greenTiff };
    }));
    const r = await fetchSatelliteIndex(BBOX, 'ndwi');
    expect(r).toBeNull();
  });
});

// ═══════════════════════════════════════
// B2893：fetchSatelliteIndex bbox 有效性守卫（乱序/退化/出界 bbox 静默 null，
// 与 B2826 调用侧有限性守卫互补的最后一道防线——不发注定 400 的无效出站）
// ═══════════════════════════════════════

describe('B2893 bbox 有效性守卫', () => {
  // B3769：卫星指数有**源级冷却**（连续失败 2 次 → 30 分钟不出站）——模块级状态必须逐用例清，
  // 否则"失败路径"用例跑在前会把后面的"成功路径"用例直接短路（实测 3 条用例因此红）
  beforeEach(() => { vi.stubGlobal('fetch', vi.fn()); clearSatelliteIndexCacheForTests(); resetSatelliteSourceHealthForTest(); });
  afterEach(() => { vi.unstubAllGlobals(); clearSatelliteIndexCacheForTests(); resetSatelliteSourceHealthForTest(); });

  it('乱序 bbox（west>=east）→ null 且零网络请求', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchSatelliteIndex([116.05, 39.0, 116.0, 39.05], 'ndwi');
    expect(r).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('退化 bbox（south>=north）→ null 且零网络请求', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchSatelliteIndex([116.0, 39.05, 116.05, 39.05], 'ndwi');
    expect(r).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('非有限 bbox（NaN/Infinity）→ null 且零网络请求（B2826 调用侧残余面兜底）', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchSatelliteIndex([NaN, 39, 116.05, 39.05] as [number, number, number, number], 'ndwi')).toBeNull();
    expect(await fetchSatelliteIndex([116, 39, Infinity, 39.05] as [number, number, number, number], 'ndvi')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('出界 bbox（经度 >180）→ null 且零网络请求', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(await fetchSatelliteIndex([116.0, 39.0, 190, 39.05] as [number, number, number, number], 'ndwi')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('合法 bbox 不受守卫影响（B2826 语证回归：BBOX 仍透传）', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 404 });
    vi.stubGlobal('fetch', fetchMock);
    await fetchSatelliteIndex(BBOX, 'ndwi');
    expect(fetchMock).toHaveBeenCalledTimes(2); // ndwi green+nir 两波段各 1 次
    const url = String(fetchMock.mock.calls[0][0]);
    expect(url).toContain('bbox=116,39,116.05,39.05');
  });
});
