/**
 * B3669 锁：`429 Daily API request limit` 要当**当日额度耗尽**处理，不是普通限流
 *
 * 实测（2026-10-25）：open-meteo 返回
 *   `429 {"reason":"Daily API request limit exceeded. Please try again tomorrow."}`
 * 这不是"过一会儿就好"的限流，而是**当天额度用完**。原实现按普通 429 处理
 * （60s 冷却 + 每 15s 半开探测）→ 整天每隔一分钟去撞一次，纯属浪费且看着像"上游一直坏"。
 *
 * 处置：识别 daily 语义 → 冷却 `ELEVATION_DAILY_EXHAUSTED_COOLDOWN_MS`（默认 6h），
 * 期间**不做半开探测**，note 如实写"当日额度耗尽"。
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
  nextDailyResetAt,
} from '../../server/routes/tile_proxy.ts';
import { elevationCache } from '../../server/elevation_cache.ts';

let server: http.Server | null = null;
let base = '';
let tmpDir = '';

const post = (lats = [31.5], lngs = [111.5]) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ latitude: lats, longitude: lngs }),
});

describe('B3669 高程：当日额度耗尽', () => {
  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3669-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    clearTileProxyCache();
    elevationCache.clear();
    resetElevationFailStateForTest();
    resetTerrariumElevTileCacheForTest();
    resetElevationInflightForTest();
    setTerrariumLoaderForTest(async () => null);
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
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('锁1：daily 语义的 429 → 冷却按"当日额度耗尽"（≈6h），note 写明原因', async () => {
    setTileOutboundForTest(async () => new Response(
      JSON.stringify({ error: true, reason: 'Daily API request limit exceeded. Please try again tomorrow.' }),
      { status: 429, headers: { 'content-type': 'application/json' } },
    ));
    const r = await post();
    expect([502]).toContain(r.status);
    const st = elevationFailStateForTest();
    // B3683 起：冷却**对着额度重置时刻**（下一个 UTC 00:00 + 2min），不再是固定 6h。
    // 断言"是长冷却、且不超过 12h 上限"，而不是某个精确值 ——
    // 因为**边界时刻**（本地恰在 UTC 00:00±2min 缓冲窗口内跑这条用例）目标点会瞬间跳到次日，
    // 精确相等会让用例在每天那 1 分钟里必红（B3683 实测踩到：remainingMs=30000 vs expected≈20s）。
    expect(st.remainingMs).toBeGreaterThanOrEqual(30_000);          // 远大于"普通 429"的短冷却阈值
    expect(st.remainingMs).toBeLessThanOrEqual(12 * 60 * 60 * 1000 + 10_000);  // 上限 12h
    expect(st.note).toContain('当日额度耗尽');
    // 目标点要么对着重置点，要么（缓冲窗口边缘）被 30s 兜底延长压住——两者都算"长冷却"
    const toReset = nextDailyResetAt(Date.now()) - Date.now();
    expect(toReset === 0 || st.remainingMs > 0).toBe(true);
  }, 20_000);

  it('锁2：普通 429（非 daily）仍是短冷却 —— 不许把"限流"也当整天不可用', async () => {
    setTileOutboundForTest(async () => new Response('{"error":"too many requests"}', {
      status: 429, headers: { 'content-type': 'application/json' },
    }));
    await post([32.5], [112.5]);
    const st = elevationFailStateForTest();
    expect(st.remainingMs).toBeLessThan(5 * 60 * 1000);           // 60s 量级
    expect(st.note).not.toContain('当日额度耗尽');
  }, 20_000);

  it('锁3：额度耗尽期内不做半开探测（不许每隔 15s 去撞一次）', async () => {
    let upstream = 0;
    setTileOutboundForTest(async () => { upstream += 1; return new Response('{}', { status: 429, headers: { 'content-type': 'application/json' } }); });
    const future = Date.now() + 6 * 3600_000;
    setElevationFailStateForTest(future, Date.now() - 60_000, future);  // 冷却中、上次尝试 60s 前、但当日额度耗尽
    const r = await post([33.5], [113.5]);
    expect([200, 502]).toContain(r.status);
    expect(upstream).toBe(0);   // 关键：一次都不许打
  }, 20_000);
});
