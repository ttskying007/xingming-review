/**
 * B3665 锁：高程**兜底也要有总预算**（否则 429 一来就有 10–21s 长尾）
 *
 * 实测（2026-10-25）：`POST /api/dem/elevation` 当天出现 **20,991 / 13,972 / 10,232ms**。
 * 直连复核发现 open-meteo 已对我的探针返回 **429（限流）**；而慢请求走的正是
 * 「主源 4s 超时 → terrarium 兜底」，兜底原本是「瓦片数 × 3 镜像 × 5s」**没有总预算**。
 *
 * 处置：①兜底整体预算 `ELEVATION_FALLBACK_BUDGET_MS`（默认 6000），超预算的瓦片不再尝试，
 * 缺失点按"没取到"处理（**不编造高程**）并在 `fallbackError` 里写"预算耗尽"；
 * ②429 的冷却从 30s 抬到 `ELEVATION_429_COOLDOWN_MS`（默认 60s）——30s 太短，冷却一过又撞。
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
  elevationFailStateForTest,
} from '../../server/routes/tile_proxy.ts';
import { elevationCache } from '../../server/elevation_cache.ts';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');

let server: http.Server | null = null;
let base = '';
let tmpDir = '';

const post = (lats: number[], lngs: number[]) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ latitude: lats, longitude: lngs }),
});

describe('B3665 高程兜底预算', () => {
  beforeEach(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3665-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    process.env.ELEVATION_FALLBACK_BUDGET_MS = '1200';   // 测试用小预算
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
    delete process.env.ELEVATION_FALLBACK_BUDGET_MS;
    setTerrariumLoaderForTest(async () => null);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('锁1：主源 429 + 兜底瓦片永不返回 → 必须在"主源预算 + 兜底预算"内失败（不许 20s 长尾）', async () => {
    setTileOutboundForTest(async () => new Response('{"error":"rate"}', { status: 429, headers: { 'content-type': 'application/json' } }));
    // 兜底 loader 永远挂住（模拟慢镜像）
    setTerrariumLoaderForTest(() => new Promise(() => { /* never */ }) as never);
    const lats = Array.from({ length: 40 }, (_, i) => 34.0 + i * 0.01);
    const lngs = Array.from({ length: 40 }, (_, i) => 109.0 + i * 0.01);
    const t0 = Date.now();
    const r = await post(lats, lngs);
    const elapsed = Date.now() - t0;
    expect(r.status).toBe(502);
    const j = await r.json() as { fallbackError?: string; error?: string };
    // 诚实：必须说清"兜底为什么也没成"
    expect(String(j.fallbackError ?? '')).toBeTruthy();
    // B3699：主源不可用时兜底预算放宽到 12s（仍必须有上限；旧行为是"瓦片×镜像×5s"无界）
    expect(elapsed).toBeLessThan(16_000);
    expect(elapsed).toBeGreaterThanOrEqual(5_500);  // 反证：确实等过一段（不是立刻放弃）
  }, 30_000);

  it('锁2：兜底超预算时如实标注"预算耗尽"（不许把缺失说成"缺瓦片"含糊过去）', () => {
    expect(SRC).toContain('ELEVATION_FALLBACK_BUDGET_MS');
    expect(SRC).toContain('兜底预算耗尽');
    // 预算检查必须在批次循环里（不是只在入口查一次）
    // B3699：预算改为由调用方传入（主源可用 6s / 不可用 12s），入口仍是 `deadline = now + budget`
    const idx = SRC.indexOf('const deadline = Date.now() + Math.max(1000, budgetMs)');
    expect(idx).toBeGreaterThan(-1);
    const loopIdx = SRC.indexOf('budgetHit = true; break;');
    expect(loopIdx).toBeGreaterThan(idx);
  });

  it('锁3：429 用更长的冷却（默认 60s），其它失败仍是 30s', async () => {
    setTileOutboundForTest(async () => new Response('{"error":"rate"}', { status: 429, headers: { 'content-type': 'application/json' } }));
    setTerrariumLoaderForTest(async () => null);
    await post([34.5], [109.5]);
    const st = elevationFailStateForTest();
    expect(st.remainingMs).toBeGreaterThan(50_000);   // ≈60s（429 冷却），不是旧的 30s
    expect(String(st.note ?? '')).toContain('429');
  }, 20_000);
});
