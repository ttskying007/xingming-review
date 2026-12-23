/**
 * B3382：terrarium 兜底**并发加载**锁（阴宅冷启动 502 修复）
 *
 * 由来：`terrariumElevations` 原实现逐点 `await loadTerrariumElevTile`——冷缓存下
 * N 个 z13 瓦片 × 3 镜像 × 5s 超时串行累加，单个 elevation 请求可达 30s+，
 * 客户端（8s/批次预算）先超时，日志表现为阴宅冷启动 502。
 *
 * 修复：按键去重 → 有界并发（上限 4）→ 按入参顺序取值。语义（含全败返回 null）不变。
 *
 * 锁定：①结果顺序与逐点值正确；②并发度 >1 且 ≤4；③同键只出站一次；④全败仍 null→502。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express, { type Express } from 'express';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  tileProxyRouter,
  setTileOutboundForTest,
  setTerrariumLoaderForTest,
  resetElevationFailStateForTest,
  resetTerrariumElevTileCacheForTest,
  terrariumTileXY,
} from '../../server/routes/tile_proxy';
// B3626：高程点缓存是**进程级单例**，跨用例会互相串味 → 每个用例前清空（只改隔离，不改被测语义）
import { elevationCache } from '../../server/elevation_cache.ts';

let app: Express;
let srv: http.Server;
let base = '';

beforeEach(() => {
  elevationCache.clear();
  process.env.TILE_PROXY_ENABLED = 'true';
  app = express();
  app.use(express.json());
  app.use(tileProxyRouter);
  srv = app.listen(0);
  base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  resetElevationFailStateForTest();
  resetTerrariumElevTileCacheForTest();
});

afterEach(() => {
  vi.restoreAllMocks();
  setTerrariumLoaderForTest(null);
  setTileOutboundForTest(null);
  resetElevationFailStateForTest();
  resetTerrariumElevTileCacheForTest();
  delete process.env.TILE_PROXY_ENABLED;
  srv.close();
});

const postElevation = async (lats: number[], lngs: number[]) => {
  const t0 = Date.now();
  const resp = await fetch(`${base}/api/dem/elevation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude: lats, longitude: lngs }),
  });
  return { status: resp.status, json: await resp.json(), elapsed: Date.now() - t0 };
};

describe('B3382 terrarium 兜底并发加载', () => {
  it('① 12 点跨 12 瓦片：结果按入参顺序正确，且并发（用时显著短于串行）', async () => {
    setTileOutboundForTest(async () => new Response('down', { status: 503 }) as never);
    let inflight = 0;
    let maxInflight = 0;
    const seenUrls: string[] = [];
    setTerrariumLoaderForTest(async (url: string) => {
      seenUrls.push(url);
      inflight++;
      maxInflight = Math.max(maxInflight, inflight);
      await new Promise((r) => setTimeout(r, 120));
      inflight--;
      const m = url.match(/13\/(\d+)\/(\d+)\.png/);
      const tx = Number(m![1]);
      const ty = Number(m![2]);
      const v = (tx % 1000) * 10 + (ty % 10);
      return { w: 256, h: 256, data: new Int16Array(256 * 256).fill(v) };
    });

    const lats: number[] = [];
    const lngs: number[] = [];
    for (let i = 0; i < 12; i++) { lats.push(30 + i * 0.1); lngs.push(120 + i * 0.1); }

    const { status, json, elapsed } = await postElevation(lats, lngs);
    expect(status).toBe(200);
    expect(json.source).toBe('terrarium');

    // 逐点期望值（由独立投影函数算出瓦片号）
    const expected = lats.map((lat, i) => {
      const [tx, ty] = terrariumTileXY(lat, lngs[i], 13);
      return (tx % 1000) * 10 + (ty % 10);
    });
    expect(json.elevation).toEqual(expected);

    // 有界并发：>1（确实并行）且 ≤4（不放大出站风暴）
    expect(maxInflight).toBeGreaterThan(1);
    expect(maxInflight).toBeLessThanOrEqual(4);

    // 并发性的**硬证据是 maxInflight（2..4）**，耗时只是辅助信号：
    // 四片并行 + 同批重 IO 用例（history 3×1MB 写盘）会把墙钟时间推到 1s 以上，
    // 拿"显著快于串行（<1080ms）"当断言就会假红（B3488 已踩过一次，B3554 又踩）。
    // 因此：耗时只保留"未彻底退化为串行"的宽松上限（12×120ms 串行 = 1440ms，放宽到 15s 只抓死锁/无限重试）。
    expect(elapsed).toBeLessThan(15000);
    expect(seenUrls.length).toBe(12); // 每瓦片首镜像即成功 → 12 次出站（去重后与瓦片数一致）
  });

  it('② 同瓦片多点去重：只出站**一次**加载，结果重复但正确', async () => {
    setTileOutboundForTest(async () => new Response('down', { status: 503 }) as never);
    let calls = 0;
    setTerrariumLoaderForTest(async () => {
      calls++;
      return { w: 256, h: 256, data: new Int16Array(256 * 256).fill(42) };
    });
    const lats = [31.0, 31.0, 31.0];
    const lngs = [121.0, 121.0, 121.0];
    const { status, json } = await postElevation(lats, lngs);
    expect(status).toBe(200);
    expect(json.elevation).toEqual([42, 42, 42]);
    /**
     * B4391：生产路径改成"三镜像**并行**取首成功"后，注入的 loader 只有一份 ⇒
     * 只应被调用 **1 次**（此前是"串行试三镜像"才见 3 次）。本锁的本意是
     * "**3 个点同一瓦片不许重复出站**"，与镜像次数解耦。
     */
    expect(calls).toBe(1);
  });

  it('③ 任一瓦片全败：仍返回 null 语义 → 502（不因并发改变失败判定）', async () => {
    setTileOutboundForTest(async () => new Response('down', { status: 503 }) as never);
    setTerrariumLoaderForTest(async () => null);
    const { status, json } = await postElevation([30, 30.2], [120, 120.2]);
    expect(status).toBe(502);
    expect(String(json.error)).toBeTruthy();
  });
});
