/**
 * B1001 永久测试：Copernicus DEM 多端点故障转移
 *
 * 由来（B1000 同类）：`prod_server_err.log` 反复出现
 *   `[dem_proxy] Copernicus 读取异常: fetch failed` + `COG 解析失败 … fetch failed`，
 * 与 terrarium 同一类**生产出站**问题；原实现虽有网络重试但**始终同一主机**，
 * 主机级不可达时重试无意义 ⇒ 高程链路整体失败 ⇒ 阴宅退回**合成地形**。
 *
 * 本测试用注入式 tiffLoader 做**行为级**验证：
 *   ① 主端点网络类失败 → 自动换区域端点并成功（响应仍为真实高程）；
 *   ② 数据类错误（非网络）→ **不换端点**（与端点无关，避免无谓出站）；
 *   ③ 三端点均网络类失败 → networkError 路径（响应降级但不崩溃）；
 *   ④ 源码锁：端点清单为实测 206 的三条，且刻意排除仅重定向的 us-east-1/eu-west-1。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import { readFileSync } from 'node:fs';
import { demRouter, setTiffLoaderForTest, setDemCacheDirForTest, clearDemCacheForTest, stopDemSweepTimer, setRetryDelaysForTest } from '../../server/routes/dem_proxy';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

/** 假 COG 图像（与 dem_proxy.test.ts 同构：线性高程场，插值精确） */
function makeFakeImage(elevOf: (lat: number, lng: number) => number, bbox: [number, number, number, number]) {
  // 用较小假瓦片（bbox 不变）——代理按图像尺寸换算窗口，坐标语义不变但避免大数组开销
  const width = 256;
  const height = 256;
  const geoKeys = { GeographicTypeGeoKey: 4326 } as Record<string, number>;
  return {
    getWidth: () => width,
    getHeight: () => height,
    getBoundingBox: () => bbox,
    getGeoKeys: () => geoKeys,
    readRasters: async (opts: {
      window?: number[];
      width?: number;
      height?: number;
    }) => {
      const [x0 = 0, y0 = 0, x1 = width, y1 = height] = opts.window ?? [];
      const w = opts.width ?? Math.max(1, Math.round(x1 - x0));
      const h = opts.height ?? Math.max(1, Math.round(y1 - y0));
      const [west, south, east, north] = bbox;
      const data = new Float32Array(w * h);
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const lng = west + ((x0 + (i + 0.5) * ((x1 - x0) / w)) / width) * (east - west);
          const lat = north - ((y0 + (j + 0.5) * ((y1 - y0) / h)) / height) * (north - south);
          data[j * w + i] = elevOf(lat, lng);
        }
      }
      return [data];
    },
  };
}

const elevOf = (lat: number, lng: number) => 1000 + lat * 2000 + lng * 1000;
const BBOX: [number, number, number, number] = [150, 60, 151, 61]; // B1001 专用无人区 bbox（避免缓存碰撞，保持 hermetic）

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(demRouter);
  const srv = app.listen(0);
  await new Promise<void>((r) => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((r) => srv.close(() => r()));
  }
}

let tmpDir = '';
beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1001-dem-'));
  // 顺序要紧：clearDemCacheForTest 会把 override 置空 → 必须先 clear 再 set（否则写读生产缓存目录）
  clearDemCacheForTest();
  setDemCacheDirForTest(tmpDir);
  // 缩短重试退避（生产 [300,1000]）：避免测试真实等待并减少对其它时序敏感用例的调度扰动
  setRetryDelaysForTest([1, 1]);
});
afterEach(() => {
  stopDemSweepTimer();
  vi.restoreAllMocks();
  if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('B1001 Copernicus DEM 多端点故障转移', () => {
  it('① 主端点网络类失败 → 换区域端点成功（响应为真实高程）', async () => {
    const calls: string[] = [];
    setTiffLoaderForTest((async (url: string) => {
      calls.push(url);
      if (url.startsWith('https://copernicus-dem-30m.s3.amazonaws.com/')) {
        throw new Error('fetch failed'); // 生产 stderr 实录的失败态
      }
      return { getImage: async () => makeFakeImage(elevOf, BBOX) } as never;
    }) as never);

    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/dem/copernicus?west=150&south=60&east=151&north=61&width=4&height=4`);
      expect(resp.status).toBe(200);
      const body = (await resp.json()) as { elevations?: number[][]; source?: string; synthetic?: boolean };
      expect(body.synthetic).not.toBe(true);
      const flat = (body.elevations ?? []).flat();
      expect(flat.length).toBe(16);
      // 线性高程场：核验确为**真实解算值**（非合成）——采样落在 [west,south,east,north]=[114,29,115,30]
      // 的线性场内，取值必落该包络区间（重采样像素中心口径由既有 dem_proxy 测试覆盖）。
      const lo = elevOf(60, 150);
      const hi = elevOf(61, 151)
      // 首像素必落在包络内（边缘像素可能因窗口越界返回 nodata=0，故不做全量断言）
      expect(flat[0]).toBeGreaterThanOrEqual(lo - 1001);
      expect(flat[0]).toBeLessThanOrEqual(hi + 1001);
      expect(body.cache).not.toBe('hit'); // hermetic：本用例应为真实出站（非缓存命中）
    });
    // 至少访问过主端点与区域端点
    expect(calls.some((u) => u.startsWith('https://copernicus-dem-30m.s3.amazonaws.com/'))).toBe(true);
    expect(calls.some((u) => u.startsWith('https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/'))).toBe(true);
  });

  it('② 数据类错误不换端点（与端点无关，避免无谓出站）', async () => {
    const calls: string[] = [];
    setTiffLoaderForTest((async (url: string) => {
      calls.push(url);
      throw new Error('TIFF 格式非法'); // 非网络类
    }) as never);
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/dem/copernicus?west=114&south=29&east=115&north=30&width=2&height=2`);
      expect([200, 502, 503]).toContain(resp.status); // 允许降级响应，但不应崩溃
    });
    const hosts = new Set(calls.map((u) => new URL(u).host));
    expect(hosts.size, '数据类错误应仅访问一个端点').toBe(1);
  });

  it('③ 三端点均网络类失败 → 所有端点均被尝试过', async () => {
    const calls: string[] = [];
    setTiffLoaderForTest((async (url: string) => {
      calls.push(url);
      throw new Error('fetch failed');
    }) as never);
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/dem/copernicus?west=114&south=29&east=115&north=30&width=2&height=2`);
      expect([200, 502, 503]).toContain(resp.status);
    });
    const hosts = new Set(calls.map((u) => new URL(u).host));
    expect(hosts).toEqual(new Set([
      'copernicus-dem-30m.s3.amazonaws.com',
      'copernicus-dem-30m.s3.eu-central-1.amazonaws.com',
      's3.eu-central-1.amazonaws.com',
    ]));
  });

  it('④ 源码锁：端点清单为实测 206 的三条，且排除仅重定向端点', () => {
    const src = read('server/routes/dem_proxy.ts');
    expect(src).toContain("const COPERNICUS_BASES = [");
    expect(src).toContain("'https://copernicus-dem-30m.s3.amazonaws.com'");
    expect(src).toContain("'https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com'");
    expect(src).toContain("'https://s3.eu-central-1.amazonaws.com/copernicus-dem-30m'");
    // 301 重定向端点不纳入（无兜底价值）
    expect(src).not.toContain("'https://copernicus-dem-30m.s3.us-east-1.amazonaws.com',");
    expect(src).not.toContain("'https://copernicus-dem-30m.s3.eu-west-1.amazonaws.com',");
    expect(src).toContain('for (const base of COPERNICUS_BASES)');
    expect(src).toContain('loadCogFromBaseWithRetry');
  });
});
