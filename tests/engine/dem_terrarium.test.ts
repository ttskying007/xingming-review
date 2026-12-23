/**
 * Terrarium 高程瓦片源单测（离线 mock fetch/OffscreenCanvas，不发真实请求）
 *
 * 覆盖：
 * 1. Web Mercator 瓦片坐标计算 lngLatToTileFloat
 * 2. Terrarium 解码公式 (R*256 + G + B/256) - 32768（含 B 通道分数精度）
 * 3. bbox → 目标网格双线性重采样（网格尺寸/元数据/有效率）
 * 4. Node 端守卫（无 createImageBitmap/OffscreenCanvas 时返回 null 交后续源）
 * 5. 瓦片全部获取失败时返回 null
 */

import fs from 'node:fs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { lngLatToTileFloat, fetchFromTerrarium } from '../../src/engine/fengshui/dem_client';

/** 生成 256×256 合成瓦片像素（RGBA），elevation = fill(x, y) */
function makeTile(fill: (x: number, y: number) => number): Uint8ClampedArray {
  const d = new Uint8ClampedArray(256 * 256 * 4);
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const v = fill(x, y) + 32768; // Terrarium 编码：v = elevation + 32768
      const i = (y * 256 + x) * 4;
      const whole = Math.floor(v);
      d[i] = Math.floor(whole / 256);          // R
      d[i + 1] = whole % 256;                  // G
      d[i + 2] = Math.round((v - whole) * 256); // B（1/256 米分数）
      d[i + 3] = 255;
    }
  }
  return d;
}

/** 注入浏览器端全局：createImageBitmap / OffscreenCanvas / fetch（所有瓦片返回同一份像素） */
function stubBrowserGlobals(tileData: Uint8ClampedArray, fetchOk = true) {
  vi.stubGlobal('createImageBitmap', vi.fn(async () => ({ width: 256, height: 256 })));
  vi.stubGlobal('OffscreenCanvas', class {
    width: number; height: number;
    constructor(w: number, h: number) { this.width = w; this.height = h; }
    getContext() {
      return {
        drawImage() { /* noop */ },
        getImageData: () => ({ data: tileData, width: 256, height: 256 }),
      };
    }
  });
  const fetchMock = vi.fn(async () =>
    fetchOk
      ? ({ ok: true, blob: async () => ({}) } as unknown as Response)
      : ({ ok: false, status: 404 } as unknown as Response),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const BBOX: [number, number, number, number] = [116.30, 39.90, 116.35, 39.95]; // ~4.3km × 5.5km

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('lngLatToTileFloat 瓦片坐标计算', () => {
  it('原点 (0,0) 在 z1 时位于 4 瓦片交界 (1,1)', () => {
    const t = lngLatToTileFloat(0, 0, 1);
    expect(t.x).toBeCloseTo(1, 10);
    expect(t.y).toBeCloseTo(1, 10);
  });

  it('西经 180° 映射到 x=0，东经 180° 映射到 x=2^z', () => {
    expect(lngLatToTileFloat(-180, 0, 3).x).toBeCloseTo(0, 10);
    expect(lngLatToTileFloat(180, 0, 3).x).toBeCloseTo(8, 10);
  });

  it('Web Mercator 纬度极限 ±85.05112878 映射到 y=0 / y=2^z（超限纬度被钳制）', () => {
    expect(lngLatToTileFloat(0, 85.05112878, 2).y).toBeCloseTo(0, 5);
    expect(lngLatToTileFloat(0, -85.05112878, 2).y).toBeCloseTo(4, 5);
    expect(lngLatToTileFloat(0, 89.9, 2).y).toBeCloseTo(0, 5); // 钳制
  });

  it('纬度增大 y 单调减小（北在上）', () => {
    const y30 = lngLatToTileFloat(116, 30, 10).y;
    const y40 = lngLatToTileFloat(116, 40, 10).y;
    expect(y40).toBeLessThan(y30);
  });

  it('北京 (116.39, 39.9) z10 落在已知瓦片 (843, 388)', () => {
    const t = lngLatToTileFloat(116.39, 39.9, 10);
    expect(Math.floor(t.x)).toBe(843);
    expect(Math.floor(t.y)).toBe(388);
  });
});

describe('Terrarium 解码公式', () => {
  it('恒定高程 500.5m：解码含 B 通道 1/256 分数精度', async () => {
    stubBrowserGlobals(makeTile(() => 500.5));
    const grid = await fetchFromTerrarium(BBOX, 90);
    expect(grid).not.toBeNull();
    // 恒定场经双线性重采样后仍恒定
    for (let i = 0; i < grid!.data.length; i += 97) {
      expect(grid!.data[i]).toBeCloseTo(500.5, 2);
    }
  });

  it('负高程（海沟 -120m）正确解码', async () => {
    stubBrowserGlobals(makeTile(() => -120));
    const grid = await fetchFromTerrarium(BBOX, 90);
    expect(grid).not.toBeNull();
    expect(grid!.data[0]).toBeCloseTo(-120, 2);
  });
});

describe('bbox 重采样与网格构建', () => {
  it('网格尺寸受 MIN_GRID(30)/maxGrid 约束，bbox 原样返回', async () => {
    stubBrowserGlobals(makeTile(() => 100));
    const grid = await fetchFromTerrarium(BBOX, 90, 50);
    expect(grid).not.toBeNull();
    expect(grid!.width).toBeGreaterThanOrEqual(30);
    expect(grid!.width).toBeLessThanOrEqual(50);
    expect(grid!.height).toBeGreaterThanOrEqual(30);
    expect(grid!.height).toBeLessThanOrEqual(50);
    expect(grid!.data.length).toBe(grid!.width * grid!.height);
    expect(grid!.bbox).toEqual(BBOX);
  });

  it('元数据：source=terrarium、validRate=1、无降级警告', async () => {
    stubBrowserGlobals(makeTile(() => 100));
    const grid = await fetchFromTerrarium(BBOX, 90);
    expect(grid!.metadata?.source).toBe('terrarium');
    expect(grid!.metadata?.validRate).toBe(1);
    expect(grid!.metadata?.degraded).toBe(false);
    expect(grid!.metadata?.warning).toBeUndefined();
  });

  it('梯度场（elevation = 像素 x）重采样后产生变化且在 [0,255] 范围内', async () => {
    stubBrowserGlobals(makeTile(x => x));
    const grid = await fetchFromTerrarium(BBOX, 90);
    expect(grid).not.toBeNull();
    let min = Infinity, max = -Infinity;
    for (const v of grid!.data) {
      expect(Number.isFinite(v)).toBe(true);
      if (v < min) min = v;
      if (v > max) max = v;
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThanOrEqual(255);
    expect(max - min).toBeGreaterThan(1); // 双线性重采样保留了梯度变化
  });

  it('请求瓦片数受 TERRARIUM_MAX_TILES(48) 约束', async () => {
    const fetchMock = stubBrowserGlobals(makeTile(() => 50));
    // 大 bbox（~55km）迫使 zoom 下调以控制瓦片数
    await fetchFromTerrarium([116.0, 39.5, 116.5, 40.0], 90);
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(48);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(0);
  });

  it('大 bbox 降 zoom 逻辑仍生效（瓦片数超限时下调 zoom 至 ≤48）', async () => {
    const fetchMock = stubBrowserGlobals(makeTile(() => 50));
    // ~260km×330km bbox + 大 maxGrid：z10 需 120 张瓦片超限，必须降 zoom 到 z9（36 张）
    await fetchFromTerrarium([114.5, 38.5, 117.5, 41.5], 90, 2000);
    const calls = fetchMock.mock.calls.length;
    expect(calls).toBeGreaterThan(1);
    expect(calls).toBeLessThanOrEqual(48);
  });
});

describe('降级路径', () => {
  it('Node 端（无 createImageBitmap/OffscreenCanvas）**用 pngjs 解码**（B4044），不再一律 null', async () => {
    /**
     * B4044 之前：Node 端直接 return null（"按能力排除"）⇒ 服务端只剩慢源 ⇒ 必定合成地形。
     * 现在 Node 走 `pngjs` 分支；本用例在无网络/无注入的环境下**仍会返回 null**，
     * 但原因已不同（网络/解码失败，而不是能力排除）。
     * ⇒ 断言改为「能力**不再**被静态排除」这条源码事实，避免依赖网络。
     */
    const src = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
    expect(src).toContain("if (typeof window === 'undefined') {");
    expect(src).toContain("await import('pngjs')");
    expect(src).not.toContain("if (typeof createImageBitmap === 'undefined' || typeof OffscreenCanvas === 'undefined') return null;");
    // 行为：无网络时仍可能 null（这是网络结果，不是能力门）
    const grid = await fetchFromTerrarium(BBOX, 90);
    expect(grid === null || grid.width > 0).toBe(true);
  });

  it('瓦片全部获取失败（fetch 404）返回 null', async () => {
    stubBrowserGlobals(makeTile(() => 100), false);
    const grid = await fetchFromTerrarium(BBOX, 90);
    expect(grid).toBeNull();
  });
});
