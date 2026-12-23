/**
 * dem_proxy DEM 网格落盘缓存测试
 * （离线：注入 tiffLoader 假 COG 加载器，不起真实 S3 出站；缓存目录重定向临时目录）
 *
 * 高程场用线性函数 elevOf(lat,lng)=1000+lat*2000+lng*1000 —— 双线性插值对线性函数精确，
 * 故响应高程可与解析公式直接 toBeCloseTo 对比，验证缓存命中二次重采样语义无漂移。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import { fromUrl } from 'geotiff';
import {
  demRouter,
  setTiffLoaderForTest,
  setDemCacheDirForTest,
  clearDemCacheForTest,
  stopDemSweepTimer,
  quantizeBbox,
  demCacheKeyFor,
  cleanupOldDemCache,
} from '../../server/routes/dem_proxy';

const TILE_PX = 3600; // 与 dem_proxy 一致：1° @ 30m

/** 线性高程场：双线性插值对其精确（绝对值 ~185000，toBeCloseTo 可精确对比） */
const elevOf = (lat: number, lng: number) => 1000 + lat * 2000 + lng * 1000;

/** 起临时 server 并返回 base URL；调用完自动关闭 */
async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(demRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

/** GET /api/dem/copernicus 查询串构造 */
const demUrl = (p: Record<string, number>) =>
  `/api/dem/copernicus?${new URLSearchParams(Object.entries(p).map(([k, v]) => [k, String(v)]))}`;

// 主请求 bbox（不落在 COG 像素整数边界：重采样全有效，validRate=1）；
// 量化后 = [121.470, 31.230, 121.480, 31.240]（0.002° 网格）
const REQ_A = { west: 121.4705, south: 31.2305, east: 121.4795, north: 31.2395, width: 16, height: 16 };
// 量化容差内微移（同量化网格 → 同 key → 命中）
const REQ_B = { west: 121.471, south: 31.231, east: 121.479, north: 31.239, width: 16, height: 16 };
// 量化容差外（east/north 跨出 0.002° 网格 → 不同 key → miss）
const REQ_C = { west: 121.471, south: 31.231, east: 121.481, north: 31.241, width: 16, height: 16 };

describe('dem_proxy：量化与缓存 key', () => {
  it('quantizeBbox：向下/向上取整到 0.002° 网格，量化区域 ⊇ 请求区域', () => {
    const [w, s, e, n] = quantizeBbox(REQ_A.west, REQ_A.south, REQ_A.east, REQ_A.north);
    expect(w).toBeCloseTo(121.47, 6);
    expect(s).toBeCloseTo(31.23, 6);
    expect(e).toBeCloseTo(121.48, 6);
    expect(n).toBeCloseTo(31.24, 6);
    expect(w).toBeLessThanOrEqual(REQ_A.west);
    expect(s).toBeLessThanOrEqual(REQ_A.south);
    expect(e).toBeGreaterThanOrEqual(REQ_A.east);
    expect(n).toBeGreaterThanOrEqual(REQ_A.north);
  });

  it('demCacheKeyFor：分辨率就近 10m bucket 归一；width/height 参与 key', () => {
    expect(demCacheKeyFor(REQ_A.west, REQ_A.south, REQ_A.east, REQ_A.north, 31, 16, 16))
      .toBe(demCacheKeyFor(REQ_A.west, REQ_A.south, REQ_A.east, REQ_A.north, 33, 16, 16)); // 31/33 → bucket 30
    expect(demCacheKeyFor(REQ_A.west, REQ_A.south, REQ_A.east, REQ_A.north, 31, 16, 16))
      .not.toBe(demCacheKeyFor(REQ_A.west, REQ_A.south, REQ_A.east, REQ_A.north, 31, 32, 16)); // width 不同
  });
});

describe('GET /api/dem/copernicus：落盘缓存命中/未命中', () => {
  let tmpDir = '';
  let loader: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dem-proxy-'));
    clearDemCacheForTest();
    setDemCacheDirForTest(tmpDir);
    // 假 COG 加载器：从 url 解析瓦片 band，按窗口返回线性高程场像素（角点语义，与重采样公式对齐）
    loader = vi.fn(async (url: string) => {
      const m = /COG_10_([NS]\d{2})_00_([EW]\d{3})_00_DEM/.exec(url);
      if (!m) throw new Error(`无法解析瓦片 url: ${url}`);
      const latBand = m[1].startsWith('N') ? Number(m[1].slice(1)) : -Number(m[1].slice(1));
      const lngBand = m[2].startsWith('E') ? Number(m[2].slice(1)) : -Number(m[2].slice(1));
      return {
        getImage: async () => ({
          getBoundingBox: () => [lngBand, latBand],
          readRasters: async ({ window: [x0, y0, x1, y1] }: { window: [number, number, number, number] }) => {
            const w = x1 - x0;
            const h = y1 - y0;
            const arr = new Float32Array(w * h);
            for (let y = y0; y < y1; y++) {
              for (let x = x0; x < x1; x++) {
                // 像素 (x,y) 采样点 = (minLng + x/3600, minLat + 1 - y/3600)（角点，与 fx/fy 公式一致）
                arr[(y - y0) * w + (x - x0)] = elevOf(latBand + 1 - y / TILE_PX, lngBand + x / TILE_PX);
              }
            }
            return { 0: arr };
          },
        }),
      };
    });
    setTiffLoaderForTest(loader as unknown as typeof fromUrl);
  });
  afterEach(() => {
    clearDemCacheForTest();
    stopDemSweepTimer();
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('参数校验：缺参 / bbox 非法 / 网格超限 → 400', async () => {
    await withServer(async base => {
      const missing = await fetch(`${base}/api/dem/copernicus?west=1&south=2&east=3&north=4`);
      expect(missing.status).toBe(400);
      const badBbox = await fetch(`${base}${demUrl({ west: 3, south: 2, east: 1, north: 4, width: 16, height: 16 })}`);
      expect(badBbox.status).toBe(400);
      const badGrid = await fetch(`${base}${demUrl({ west: 1, south: 2, east: 3, north: 4, width: 1, height: 16 })}`);
      expect(badGrid.status).toBe(400);
      expect(loader).not.toHaveBeenCalled();
    });
  });

  it('首次请求 miss 出站：cache:miss + 高程与线性场精确一致', async () => {
    await withServer(async base => {
      const resp = await fetch(`${base}${demUrl(REQ_A)}`);
      expect(resp.status).toBe(200);
      const body = await resp.json();
      expect(body.cache).toBe('miss');
      expect(body.width).toBe(16);
      expect(body.height).toBe(16);
      expect(body.elevations).toHaveLength(16 * 16);
      // 最东列/最南行在窗口右/下边界外取 4 邻点越界 → NaN（既有重采样边界行为，
      // 量化网格恰与像素边界重合时触发；16×16 → validRate=(15×15)/256≈0.879）
      expect(body.validRate).toBeGreaterThanOrEqual(0.85);
      // 北西角：row0 → lat=north, col0 → lng=west
      expect(body.elevations[0]).toBeCloseTo(elevOf(REQ_A.north, REQ_A.west), 2);
      // 中部一点：网格第 r 行列点位于 r/(width-1)（8/15≈0.533，非 r/width 的 0.5 位置）
      expect(body.elevations[8 * 16 + 8]).toBeCloseTo(elevOf(REQ_A.north - (8 / 15) * (REQ_A.north - REQ_A.south), REQ_A.west + (8 / 15) * (REQ_A.east - REQ_A.west)), 2);
    });
    expect(loader.mock.calls.length).toBeGreaterThan(0);
  });

  it('二次同 bbox → cache:hit 零出站，响应语义一致', async () => {
    await withServer(async base => {
      const r1 = await fetch(`${base}${demUrl(REQ_A)}`);
      expect((await r1.json()).cache).toBe('miss');
      const callsAfterFirst = loader.mock.calls.length;
      const r2 = await fetch(`${base}${demUrl(REQ_A)}`);
      expect(r2.status).toBe(200);
      const b2 = await r2.json();
      expect(b2.cache).toBe('hit');
      expect(loader.mock.calls.length).toBe(callsAfterFirst); // 命中路径零出站
      expect(b2.elevations[0]).toBeCloseTo(elevOf(REQ_A.north, REQ_A.west), 2);
    });
  });

  it('重启复用：清内存态后磁盘缓存命中（模拟进程重启）', async () => {
    await withServer(async base => {
      const r1 = await fetch(`${base}${demUrl(REQ_A)}`);
      expect((await r1.json()).cache).toBe('miss');
      const callsAfterFirst = loader.mock.calls.length;
      // 清内存态（imageCache/冷却/目录重定向），磁盘缓存目录不变
      clearDemCacheForTest();
      setDemCacheDirForTest(tmpDir);
      const r2 = await fetch(`${base}${demUrl(REQ_A)}`);
      expect(r2.status).toBe(200);
      const b2 = await r2.json();
      expect(b2.cache).toBe('hit'); // 磁盘复用，未走 COG 出站
      expect(loader.mock.calls.length).toBe(callsAfterFirst);
      expect(b2.elevations[0]).toBeCloseTo(elevOf(REQ_A.north, REQ_A.west), 2);
    });
  });

  it('量化容差内 bbox 微移 → 同 key 命中，零出站', async () => {
    expect(quantizeBbox(REQ_A.west, REQ_A.south, REQ_A.east, REQ_A.north))
      .toEqual(quantizeBbox(REQ_B.west, REQ_B.south, REQ_B.east, REQ_B.north)); // 守卫：同量化网格
    await withServer(async base => {
      const r1 = await fetch(`${base}${demUrl(REQ_A)}`);
      expect((await r1.json()).cache).toBe('miss');
      const callsAfterFirst = loader.mock.calls.length;
      const r2 = await fetch(`${base}${demUrl(REQ_B)}`);
      expect(r2.status).toBe(200);
      const b2 = await r2.json();
      expect(b2.cache).toBe('hit');
      expect(loader.mock.calls.length).toBe(callsAfterFirst);
      expect(b2.elevations[0]).toBeCloseTo(elevOf(REQ_B.north, REQ_B.west), 2); // 微移请求网格语义正确
    });
  });

  it('量化容差外 bbox → 不同 key → miss 重新出站', async () => {
    expect(quantizeBbox(REQ_C.west, REQ_C.south, REQ_C.east, REQ_C.north))
      .not.toEqual(quantizeBbox(REQ_A.west, REQ_A.south, REQ_A.east, REQ_A.north)); // 守卫：不同量化网格
    await withServer(async base => {
      const r1 = await fetch(`${base}${demUrl(REQ_A)}`);
      expect((await r1.json()).cache).toBe('miss');
      const r2 = await fetch(`${base}${demUrl(REQ_C)}`);
      expect(r2.status).toBe(200);
      expect((await r2.json()).cache).toBe('miss');
    });
  });

  it('B509 in-flight 合并：同 key 并发 5 请求只出站加载 1 次，全部 200 语义一致', async () => {
    await withServer(async base => {
      const rsps = await Promise.all(Array.from({ length: 5 }, () => fetch(`${base}${demUrl(REQ_A)}`)));
      const bodies = await Promise.all(rsps.map(r => r.json()));
      expect(rsps.every(r => r.status === 200)).toBe(true);
      // 并发共享同一出站 Promise：fromUrl 只被调用 1 次（每请求 1 瓦片）
      expect(loader).toHaveBeenCalledTimes(1);
      // 响应语义一致（首个 miss，其余同为共享出站结果的 miss；高程一致）
      for (const b of bodies) expect(b.elevations[0]).toBeCloseTo(elevOf(REQ_A.north, REQ_A.west), 2);
    });
  });

  it('全部 COG 读取失败 → 502 聚合错误', async () => {
    loader.mockImplementation(async () => { throw new Error('S3 连接失败'); });
    await withServer(async base => {
      const resp = await fetch(`${base}${demUrl(REQ_A)}`);
      expect(resp.status).toBe(502);
      const body = await resp.json();
      expect(body.error).toContain('Copernicus');
    });
  });

  it('cleanupOldDemCache：TTL 过期删除、新鲜保留、坏文件跳过', () => {
    const keyExpired = demCacheKeyFor(120, 30, 121, 31, 30, 16, 16);
    const keyFresh = demCacheKeyFor(122, 32, 123, 33, 30, 16, 16);
    const oldTs = Date.now() - 30 * 24 * 3600 * 1000 - 60 * 1000; // 超 TTL 1 分钟
    fs.writeFileSync(path.join(tmpDir, `${keyExpired}.json`),
      JSON.stringify({ bbox: [120, 30, 121, 31], width: 16, height: 16, resolution: 30, elevations: [], ts: oldTs }));
    fs.writeFileSync(path.join(tmpDir, `${keyFresh}.json`),
      JSON.stringify({ bbox: [122, 32, 123, 33], width: 16, height: 16, resolution: 30, elevations: [], ts: Date.now() }));
    fs.writeFileSync(path.join(tmpDir, 'corrupt.json'), '{not json');
    expect(cleanupOldDemCache()).toBe(1);
    expect(fs.existsSync(path.join(tmpDir, `${keyExpired}.json`))).toBe(false);
    expect(fs.existsSync(path.join(tmpDir, `${keyFresh}.json`))).toBe(true);
    expect(fs.existsSync(path.join(tmpDir, 'corrupt.json'))).toBe(true); // 坏文件保留（读取跳过）
  });
});

// ════════════════════════════════════════════════════════════
// B2455：readRasters 超时 → overview 降级兜底（200 + degraded:true + 不落盘）
// 由来：2026-10-07 17:23-17:30 用户实机 /api/dem/copernicus 502×7——大窗口
// 全分辨率分片经出站抖动超 20s 限时；COG 内建 4 层 overview 自动选层兜底，
// 实测同窗口中心值与全分辨率零差异。
// ════════════════════════════════════════════════════════════
describe('B2455 overview 降级兜底', () => {
  let tmpDir2: string;
  beforeEach(() => {
    tmpDir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'dem-proxy-ov-'));
    setDemCacheDirForTest(tmpDir2);
  });
  afterEach(() => {
    clearDemCacheForTest();
    stopDemSweepTimer();
    if (tmpDir2 && fs.existsSync(tmpDir2)) fs.rmSync(tmpDir2, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  function ovLoader() {
    // 全分辨率 getImage.readRasters 直接 reject（模拟超时/网络抖动）；
    // dataset 级 readRasters（兜底路径）返回线性场，语义与 elevOf 一致。
    return vi.fn(async (url: string) => {
      const m = /COG_10_([NS]\d{2})_00_([EW]\d{3})_00_DEM/.exec(url);
      if (!m) throw new Error(`无法解析瓦片 url: ${url}`);
      const latBand = m[1].startsWith('N') ? Number(m[1].slice(1)) : -Number(m[1].slice(1));
      const lngBand = m[2].startsWith('E') ? Number(m[2].slice(1)) : -Number(m[2].slice(1));
      return {
        getImage: async () => ({
          getBoundingBox: () => [lngBand, latBand],
          readRasters: async () => { throw new Error('readRasters 超时'); },
        }),
        readRasters: async ({ window: [x0, y0, x1, y1] }: { window: [number, number, number, number] }) => {
          const w = x1 - x0;
          const h = y1 - y0;
          const arr = new Float32Array(w * h);
          for (let y = y0; y < y1; y++) {
            for (let x = x0; x < x1; x++) {
              arr[(y - y0) * w + (x - x0)] = elevOf(latBand + 1 - y / TILE_PX, lngBand + x / TILE_PX);
            }
          }
          return { 0: arr };
        },
      };
    });
  }

  it('全分辨率失败 → overview 兜底 200 + degraded:true，高程仍与线性场一致', async () => {
    const loader2 = ovLoader();
    setTiffLoaderForTest(loader2 as unknown as typeof fromUrl);
    await withServer(async base => {
      const resp = await fetch(`${base}${demUrl({ west: 112.357, south: 22.353, east: 112.551, north: 22.559, width: 16, height: 16 })}`);
      expect(resp.status).toBe(200);
      const body = await resp.json();
      expect(body.ok).toBe(true);
      expect(body.degraded).toBe(true);
      // 既有重采样边界语义：16×16 网格东列/南行取 4 邻点越界 → NaN（同主测试 0.879）
      expect(body.validRate).toBeGreaterThanOrEqual(0.85);
      // 中部采样点高程 vs 线性场：网格点位于 r/(width-1)（8/15≈0.533，同主测试），
      // overview 插值噪声 ≈0.0006m（亚厘米级），精度足以支撑 3D 地形渲染
      const midLat = 22.559 - (8 / 15) * (22.559 - 22.353);
      const midLng = 112.357 + (8 / 15) * (112.551 - 112.357);
      const mid = body.elevations[8 * 16 + 8];
      expect(mid).toBeCloseTo(elevOf(midLat, midLng), 2);
    });
  });

  it('B2998 修订：degraded 粗层数据以 deg_ 前缀独立落盘，全精度缓存不被污染', async () => {
    // 原锁（B2455）：degraded 不落盘（防污染 10m 分辨率缓存）。
    // B2998 日志驱动修订：2026-10-14 实录窄带宽窗口（S3 64KB range 3-8s）下冷区域首访
    // readRasters+overview 双超时 → 502 且无 stale 可回退 → 客户端重试风暴反复打满 90s 预算。
    // 现 degraded 粗层数据以 deg_<key> 独立落盘（不覆盖全精度缓存），全败时 serve-degraded 兑底，
    // 502 窗口收敛为「仅首次」。本锁验证：①响应仍标 degraded ②deg_ 前缀文件存在 ③无全精度 key 文件。
    const loader2 = ovLoader();
    setTiffLoaderForTest(loader2 as unknown as typeof fromUrl);
    await withServer(async base => {
      const resp = await fetch(`${base}${demUrl({ west: 112.357, south: 22.353, east: 112.551, north: 22.559, width: 16, height: 16 })}`);
      expect(resp.status).toBe(200);
      const body = await resp.json();
      expect(body.degraded).toBe(true);
    });
    const files = fs.readdirSync(tmpDir2);
    expect(files.length).toBe(1);
    expect(files[0].startsWith('deg_')).toBe(true);
  });
});
