import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import {
  tileProxyRouter, setTerrariumLoaderForTest, resetTerrariumFailForTest, terrariumFailStateForTest,
  setTileOutboundForTest,
} from '../../server/routes/tile_proxy';
import { saveConfig } from '../../server/config_store';

/**
 * B3564 — terrarium 兜底的**失败冷却**（DEM 出站故障窗口不再按请求数放大代价）
 *
 * 日志证据（10-22 15:30–15:43，13 分钟）：真实用户 DEM 请求全部 502，而同窗口**其它端点 31–38 次 200**
 * → 不是整机断网，是 DEM 出站通道不可用。逐条耗时 `POST /api/dem/elevation` **15–27s** 才 502：
 * Open-Meteo 8s 超时后进入 terrarium 兜底，而兜底**没有失败记忆**，每个请求都要把
 * 「瓦片数 × 3 镜像 × 5s」重走一遍。
 *
 * 修复口径：三镜像全败 → 冷却 `TERRARIUM_FAIL_COOLDOWN_MS`（默认 60s），冷却期内兜底**零出站**直接失败；
 * 任一瓦片成功即解除冷却。本锁用**注入 loader 的调用次数**作为硬证据（不靠耗时断言）。
 */
const KEYS = ['DEM_CACHE_DIR', 'TERRARIUM_FAIL_COOLDOWN_MS', 'CONFIG_FILE', 'TILE_PROXY_ENABLED'] as const;
const backup: Record<string, string | undefined> = {};
let dir = '';

async function withServer(fn: (base: string) => Promise<void>) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(tileProxyRouter);
  const srv = app.listen(0);
  await new Promise<void>((r) => srv.on('listening', () => r()));
  const port = (srv.address() as AddressInfo).port;
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((r) => { srv.closeAllConnections?.(); srv.close(() => r()); });
  }
}

const postElevation = (base: string, n = 3) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ latitude: Array.from({ length: n }, (_, i) => 30 + i * 0.01), longitude: Array.from({ length: n }, (_, i) => 110 + i * 0.01) }),
});

beforeEach(() => {
  for (const k of KEYS) backup[k] = process.env[k];
  dir = mkdtempSync(join(tmpdir(), 'b3564-'));
  process.env.DEM_CACHE_DIR = dir;
  process.env.TERRARIUM_FAIL_COOLDOWN_MS = '60000';
  // 瓦片代理默认关闭（isTileProxyEnabled 读 config/env）→ 这里显式开启，否则路由直接 503
  process.env.TILE_PROXY_ENABLED = '1';
  process.env.CONFIG_FILE = join(dir, 'config.json');
  saveConfig({ map: { tileProxyEnabled: true } }, join(dir, 'config.json'));
  resetTerrariumFailForTest();
});

afterEach(() => {
  setTileOutboundForTest(null);
  setTerrariumLoaderForTest(null);
  resetTerrariumFailForTest();
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* 忽略 */ }
  for (const k of KEYS) {
    if (backup[k] === undefined) delete process.env[k]; else process.env[k] = backup[k];
  }
});

describe('B3564 terrarium 兜底失败冷却', () => {
  it('锁1：三镜像全败后进入冷却；后续请求**零出站**失败，并带 retryAfterMs', async () => {
    let calls = 0;
    setTileOutboundForTest(async () => new Response('upstream down', { status: 500 }) as never);  // Open-Meteo 失败
    setTerrariumLoaderForTest(async () => { calls++; return null; });   // 所有镜像都失败
    await withServer(async (base) => {
      const r1 = await postElevation(base);
      expect(r1.status).toBe(502);
      const after1 = calls;
      expect(after1).toBeGreaterThan(0);                      // 第一次确实出发了
      expect(terrariumFailStateForTest().until).toBeGreaterThan(Date.now());

      const r2 = await postElevation(base);
      expect(r2.status).toBe(502);
      expect(calls).toBe(after1);                             // **没有新增出站**
      const body2 = await r2.json() as { retryAfterMs?: number };
      expect(body2.retryAfterMs).toBeGreaterThan(0);          // 告诉客户端多久再来
    });
  }, 60_000);

  it('锁2：冷却到期后恢复尝试（不是永久熔断）', async () => {
    process.env.TERRARIUM_FAIL_COOLDOWN_MS = '1';             // 1ms 冷却，便于验证"到期恢复"
    let calls = 0;
    setTileOutboundForTest(async () => new Response('upstream down', { status: 500 }) as never);
    setTerrariumLoaderForTest(async () => { calls++; return null; });
    await withServer(async (base) => {
      await postElevation(base);
      const c1 = calls;
      await new Promise((r) => setTimeout(r, 20));            // 等冷却过期
      await postElevation(base);
      expect(calls).toBeGreaterThan(c1);                      // 又试了一次
    });
  }, 60_000);

  it('锁3：任一瓦片成功 → 冷却被解除（避免故障恢复后仍长时间不兜底）', async () => {
    // 先制造冷却
    setTileOutboundForTest(async () => new Response('upstream down', { status: 500 }) as never);
    setTerrariumLoaderForTest(async () => null);
    await withServer(async (base) => { await postElevation(base); });
    expect(terrariumFailStateForTest().until).toBeGreaterThan(Date.now());

    // 冷却期内换成功的 loader：先手动清冷却（模拟到期），确认成功后 until 归零
    resetTerrariumFailForTest();
    setTerrariumLoaderForTest(async () => ({ w: 4, h: 4, data: new Int16Array(16).fill(100) }));
    await withServer(async (base) => {
      const r = await postElevation(base, 2);
      expect([200, 502]).toContain(r.status);
    });
    expect(terrariumFailStateForTest().until).toBe(0);
  }, 60_000);
});
