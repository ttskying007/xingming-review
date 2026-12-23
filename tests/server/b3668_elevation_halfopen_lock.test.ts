/**
 * B3668 锁：冷却期**半开探测**——上游恢复了就该回到主源，而不是死等 60s
 *
 * 实测（2026-10-25）：open-meteo 被我的探针打到 429 后，1,637ms 就恢复（直连 200）；
 * 而我们的 60s 冷却还在，于是整整一分钟都在走 `terrarium`（2.5s，且依赖第三方）。
 * 电路断路器本来该"半开试一下"：冷却期内每 15s 允许**一次**主源探测，成功即解除冷却。
 *
 * 本锁用测试钩子 `setElevationFailStateForTest(until, lastAttemptAt)` 构造三态：
 *   ①冷却中且刚尝试过 → 走 terrarium（不许立刻再打上游）
 *   ②冷却中但已过 15s → **允许一次主源探测**，成功则回到 `source: open-meteo` 并清冷却
 *   ③探测失败 → 继续冷却（不解除）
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
  setElevationFailStateForTest,
  resetTerrariumElevTileCacheForTest,
  resetElevationInflightForTest,
  elevationFailStateForTest,
} from '../../server/routes/tile_proxy.ts';
import { elevationCache } from '../../server/elevation_cache.ts';

let server: http.Server | null = null;
let base = '';
let tmpDir = '';

const post = (lats = [30.0], lngs = [110.0]) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ latitude: lats, longitude: lngs }),
});
const okJson = (obj: unknown) => new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });

describe('B3668 高程冷却半开探测', () => {
  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3668-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    clearTileProxyCache();
    elevationCache.clear();
    resetElevationFailStateForTest();
    resetTerrariumElevTileCacheForTest();
    resetElevationInflightForTest();
    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(tileProxyRouter);
    server = http.createServer(app);
    await new Promise<void>((r) => server!.listen(0, '127.0.0.1', () => r()));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    if (server) await new Promise<void>((r) => server!.close(() => r()));
    server = null;
    setTerrariumLoaderForTest(async () => null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('锁1：冷却中且刚尝试过 → 不打上游，直接走 terrarium', async () => {
    let upstreamCalls = 0;
    setTileOutboundForTest(async () => { upstreamCalls += 1; return okJson({ elevation: [1] }); });
    setTerrariumLoaderForTest(async () => ({ /* 假瓦片 */ }) as never);
    // 冷却 60s，且"刚刚尝试过"
    setElevationFailStateForTest(Date.now() + 60_000, Date.now());
    const r = await post();
    // 关键断言：**半开未到期时绝不打上游**（兜底成不成功是另一回事：这里注入的假瓦片解码不了会 502）
    expect(upstreamCalls).toBe(0);
    expect([200, 502]).toContain(r.status);
  }, 20_000);

  it('锁2：冷却中但已过 15s → 允许一次探测，成功即回到主源并清冷却', async () => {
    let upstreamCalls = 0;
    setTileOutboundForTest(async () => { upstreamCalls += 1; return okJson({ elevation: [123] }); });
    setTerrariumLoaderForTest(async () => null);
    setElevationFailStateForTest(Date.now() + 60_000, Date.now() - 20_000);   // 上次尝试 20s 前
    const r = await post();
    const j = await r.json() as { source?: string; elevation?: number[] };
    expect(r.status).toBe(200);
    expect(upstreamCalls).toBe(1);            // 半开探测：恰好一次
    expect(j.source).toBe('open-meteo');      // 回到主源
    expect(j.elevation).toEqual([123]);
    expect(elevationFailStateForTest().remainingMs).toBe(0);  // 冷却已解除
  }, 20_000);

  it('锁3：探测失败 → 继续冷却（不许因为"试了一次"就解除）', async () => {
    setTileOutboundForTest(async () => new Response('{"e":"429"}', { status: 429, headers: { 'content-type': 'application/json' } }));
    setTerrariumLoaderForTest(async () => null);
    setElevationFailStateForTest(Date.now() + 5_000, Date.now() - 20_000);
    const r = await post([30.5], [110.5]);
    expect([502]).toContain(r.status);
    expect(elevationFailStateForTest().remainingMs).toBeGreaterThan(0);   // 仍在冷却
  }, 20_000);
});
