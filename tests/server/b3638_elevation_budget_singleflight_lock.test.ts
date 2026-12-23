/**
 * B3638 锁：高程主源「别等 8 秒」+「同一批点只出一趟站」
 *
 * 现场（2026-10-24 当天 299 次 `POST /api/dem/elevation`，来自真实探针/真实用户流量）：
 *   · 中位 **7ms**（B3626 缓存生效）、p90 **3.2s**，但最慢一串 **10–26s**；
 *   · 这些慢请求 body 都是**正好 100 个点**（`OPEN_METEO_MAX_POINTS` 上限），不是点更多；
 *   · 直连对照：同一批点 open-meteo 0.8–2.7s（p90 3.2s），**说明慢的不是上游本身**；
 *   · 读码：主源超时一直借用 `GEOCODE_TIMEOUT`（**8s**），超时后串行进 terrarium 兜底（四源 4 并发 × 5s）
 *     → 8s + 兜底 = 10–26s。且分析过程中客户端会**并发发出同一批点**，
 *       每个副本各自 8s 超时 → 上游被限流 → 兜底风暴。
 *
 * 本批两条（都不改语义）：
 *   ① 主源独立预算 `ELEVATION_PRIMARY_TIMEOUT_MS`（默认 **4000**）；
 *   ② 相同点集**单飞**（in-flight 合并，键=5 位小数排序摘要，与缓存同口径）——同批点只出一趟站。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import express from 'express';
import {
  tileProxyRouter,
  setTileOutboundForTest,
  setTerrariumLoaderForTest,
  clearTileProxyCache,
  resetElevationFailStateForTest,
  resetTerrariumElevTileCacheForTest,
  resetElevationInflightForTest,
  elevationInflightSizeForTest,
  elevationFlightKey,
} from '../../server/routes/tile_proxy.ts';
import { elevationCache } from '../../server/elevation_cache.ts';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');

const okJson = (obj: unknown) => new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });

let server: http.Server | null = null;
let base = '';
let tmpDir = '';

const startServer = async () => {
  const app = express();
  app.use(express.json());
  app.use(tileProxyRouter);
  server = http.createServer(app);
  await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
};

const postPoints = (lats: number[], lngs: number[]) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ latitude: lats, longitude: lngs }),
});

describe('B3638 高程主源预算与单飞', () => {
  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3638-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    clearTileProxyCache();
    elevationCache.clear();
    resetElevationFailStateForTest();
    resetTerrariumElevTileCacheForTest();
    resetElevationInflightForTest();
    setTerrariumLoaderForTest(async () => null);
    await startServer();
  });

  afterEach(async () => {
    if (server) await new Promise<void>((r) => server!.close(() => r()));
    server = null;
    resetElevationInflightForTest();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('锁1：点集键与顺序无关、与坐标精度同口径（5 位小数）', () => {
    const a = elevationFlightKey([31.1234561, 30.5], [121.1, 121.47]);
    const b = elevationFlightKey([30.5, 31.1234561], [121.47, 121.1]);
    expect(a).toBe(b);
    // 1m 以内的差异视为同一点（与 elevationKey 一致）
    const c = elevationFlightKey([31.1234562], [121.1]);
    const d = elevationFlightKey([31.1234561], [121.1]);
    expect(c).toBe(d);
  });

  it('锁2：并发同一批点 → 上游只被请求一次（单飞），两边结果一致', async () => {
    let calls = 0;
    setOutboundCounting(() => {
      calls += 1;
      return Promise.resolve(okJson({ elevation: [100, 200] }));
    });
    const lats = [31.0, 31.5];
    const lngs = [112.0, 112.5];
    const [r1, r2] = await Promise.all([postPoints(lats, lngs), postPoints(lats, lngs)]);
    const j1 = await r1.json() as { elevation: number[] };
    const j2 = await r2.json() as { elevation: number[] };
    expect(j1.elevation).toEqual([100, 200]);
    expect(j2.elevation).toEqual([100, 200]);
    expect(calls, '同批点必须只出一趟站').toBe(1);
  });

  it('锁3：主源超时用 4s 预算（不是 8s），超时后仍如实走兜底/失败', async () => {
    // 永不返回的上游（只能靠超时结束）；terrarium 注入 loader 返回 null → 必须 502 且带原因
    setOutboundCounting((init?: RequestInit) => new Promise((_res, reject) => {
      init?.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    }) as Promise<Response>);
    const t0 = Date.now();
    const r = await postPoints([32.0], [113.0]);
    const elapsed = Date.now() - t0;
    expect(r.status).toBe(502);
    const body = await r.json() as { error?: string; fallbackError?: string };
    expect(body.error).toBeTruthy();
    // 4s 预算 + 兜底（注入的 loader 立刻 null）→ 明显小于旧的 8s+兜底
    expect(elapsed).toBeGreaterThan(3000);
    expect(elapsed).toBeLessThan(9000);
  }, 20_000);

  it('锁4：源码级——主源不许再借用 GEOCODE_TIMEOUT，且预算可配', () => {
    expect(SRC).toContain('const ELEVATION_PRIMARY_TIMEOUT_MS = Number(process.env.ELEVATION_PRIMARY_TIMEOUT_MS ?? 4000)');
    const block = SRC.slice(SRC.indexOf("tileProxyRouter.post('/api/dem/elevation'"), SRC.indexOf("tileProxyRouter.get('/api/dem/copernicus'") > -1 ? SRC.indexOf("tileProxyRouter.get('/api/dem/copernicus'") : SRC.length);
    expect(block).toContain('ELEVATION_PRIMARY_TIMEOUT_MS');
    expect(block).not.toContain('GEOCODE_TIMEOUT');
  });

  it('锁5：单飞表在请求结束后必须清空（不许把 Promise 永久留住）', async () => {
    setOutboundCounting(() => Promise.resolve(okJson({ elevation: [7] })));
    const r = await postPoints([33.0], [114.0]);
    expect(r.status).toBe(200);
    await new Promise((res) => setTimeout(res, 50));
    expect(elevationInflightSizeForTest()).toBe(0);
  });
});

/** 小工具：替换 outbound（兼容"接收 init 拿 abort signal"的写法） */
function setOutboundCounting(fn: (init?: RequestInit) => Promise<Response>) {
  // 动态导入避免顶层耦合
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod = setTileOutboundForTest as unknown as (f: (url: string, init?: RequestInit) => Promise<Response>) => void;
  mod((_url: string, init?: RequestInit) => fn(init));
}
