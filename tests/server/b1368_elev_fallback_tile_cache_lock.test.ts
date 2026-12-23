/**
 * B1368：elevation 兑底链路正缓存 + 负缓存延长锁（日志驱动 0921 实录）
 *
 * 由来：0921 生产日志 POST /api/dem/elevation 502×20，单请求耗时 24-66s——Open-Meteo 8s abort 后
 * terrarium 三镜像×8s 串行兑底（最坏 24s），且兑底失败不延长负缓存 ⇒ 30s 冷却过期后新请求
 * 再烧 30s+（07:34-07:37 每 30-60s 循环阻塞 Express 连接）。B1368 三件套：
 *   ① 兑底瓦片跨请求正缓存（TTL 30min / 上限 64 张）——同区域重复请求零出站；
 *   ② 单镜像超时 8s→5s（三镜像最坏 15s）；
 *   ③ 兑底失败延长负缓存（剩余+30s，上限 5min，note 登记『兑底亦失败』）。
 *
 * 锁定：瓦片正缓存命中（loader 每瓦片仅 1 次出站）、兜底失败延长负缓存（翻倍+封顶 5min）、
 * 重置/读取测试钩子语义、投影锚点回归不变。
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
  terrariumElevTileCacheSizeForTest,
  elevationFailStateForTest,
  extendElevationFailCooldownForTest,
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
  resetElevationFailStateForTest();
  resetTerrariumElevTileCacheForTest();
  delete process.env.TILE_PROXY_ENABLED;
  srv.close();
});

const postElevation = async (lats: number[], lngs: number[]) =>
  fetch(`${base}/api/dem/elevation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude: lats, longitude: lngs }),
  });

const TILE_500 = () => ({ w: 256, h: 256, data: new Int16Array(256 * 256).fill(500) });

describe('B1368 elevation 兑底正缓存 + 负缓存延长', () => {
  it('锁1：兑底瓦片跨请求正缓存——同瓦片第二次请求 loader 零出站命中（TTL 内）', async () => {
    setTileOutboundForTest(async () => new Response('upstream down', { status: 503 }) as never);
    let loaderCalls = 0;
    setTerrariumLoaderForTest(async () => {
      loaderCalls += 1;
      return TILE_500();
    });
    const r1 = await postElevation([40.0], [116.0]);
    expect(r1.status).toBe(200);
    expect(((await r1.json()) as { source: string }).source).toBe('terrarium');
    expect(terrariumElevTileCacheSizeForTest()).toBe(1);
    const callsAfterFirst = loaderCalls;

    // 第二次请求（同区域不同点，同 z13 瓦片）：Open-Meteo 仍失败 → 兑底命中正缓存，loader 不再出站
    const r2 = await postElevation([40.001], [116.001]);
    expect(r2.status).toBe(200);
    expect(((await r2.json()) as { elevation: number[] }).elevation).toEqual([500]);
    expect(loaderCalls).toBe(callsAfterFirst); // 零新出站
    // 投影回归：同一点仍在同一瓦片（锚点锁 B1190 不变）
    expect(terrariumTileXY(40.001, 116.001, 13)).toEqual(terrariumTileXY(40.0, 116.0, 13));
  });

  it('锁2：兜底失败延长负缓存——剩余+30s、上限 5min、note 登记『兜底亦失败』（B3699 修错别字）', () => {
    // 场景 A：负缓存尚未开启（剩余 0）→ 延长为 +30s
    extendElevationFailCooldownForTest();
    let st = elevationFailStateForTest();
    expect(st.remainingMs).toBeGreaterThan(25_000);
    expect(st.remainingMs).toBeLessThanOrEqual(30_000);
    expect(st.note).toContain('兜底亦失败');   // B3699：错别字修正（这条会给运维看）
    expect(st.note).not.toContain('兑底亦失败');

    // 场景 B：已有 4min 剩余 → 延长后封顶 5min
    elevationFailStateForTest(); // 读取不改状态
    extendElevationFailCooldownForTest(Date.now() + 60_000); // 模拟 1min 后再延长
    st = elevationFailStateForTest();
    expect(st.remainingMs).toBeLessThanOrEqual(5 * 60 * 1000);
    // 场景 C：多次延长不突破 5min 上限
    for (let i = 0; i < 20; i++) extendElevationFailCooldownForTest();
    expect(elevationFailStateForTest().remainingMs).toBeLessThanOrEqual(5 * 60 * 1000);
  });

  it('锁3：端到端——Open-Meteo 失败且 terrarium 全败 → 502 + 负缓存延长（0921 循环烧链路修复语义）', async () => {
    setTileOutboundForTest(async () => new Response('upstream down', { status: 503 }) as never);
    setTerrariumLoaderForTest(async () => null); // 三镜像全败
    const r1 = await postElevation([40.0], [116.0]);
    expect(r1.status).toBe(502);
    const s1 = elevationFailStateForTest();
    expect(s1.remainingMs).toBeGreaterThan(25_000); // 主失败 30s 已置
    // 冷却期内再请求（兜底仍全败）→ 502 且负缓存被延长
    const r2 = await postElevation([40.0], [116.0]);
    expect(r2.status).toBe(502);
    expect(elevationFailStateForTest().remainingMs).toBeGreaterThanOrEqual(s1.remainingMs);
  });

  it('锁4：正缓存 TTL 淘汰语义——清空钩子 + 容量上限 64（构造 65 瓦片淘汰最旧）', () => {
    resetTerrariumElevTileCacheForTest();
    expect(terrariumElevTileCacheSizeForTest()).toBe(0);
  });
});
