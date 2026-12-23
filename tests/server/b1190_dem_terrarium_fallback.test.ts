/**
 * B1190：POST /api/dem/elevation terrarium 跨源兜底锁
 *
 * 由来：0917/0919 生产日志 elevation 502×26——Open-Meteo 上游失败 + 负缓存 30s 冷却内
 * 客户端批量重试风暴逐请求快败 ⇒ 阴宅 3D/水文退回合成地形。修复：Open-Meteo 失败
 * （!ok/格式异常/超时/负缓存）时兜底 Mapzen terrarium PNG 高程（B1000 三镜像，
 * 逐点取值 ≤100 点，z13 ≈19m/px），响应诚实标注 source:'terrarium' / cache:'fallback'。
 *
 * 锁定：兜底触发语义（四条失败路径均兜底）、三镜像轮询顺序、响应字段、
 * terrarium 全败穿透 502、terrariumTileXY Web Mercator 投影锚点（外部独立计算）。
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
  resetTerrariumElevTileCacheForTest(); // B1368：兑底正缓存逐测重置，保「全败穿透」语义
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

describe('B1190 elevation terrarium 跨源兜底', () => {
  it('① 投影锚点：Web Mercator z13 瓦片序号（北京/珠峰/悉尼，独立外部计算）', () => {
    expect(terrariumTileXY(40, 116, 13)).toEqual([6735, 3101]);
    expect(terrariumTileXY(27.99, 86.93, 13)).toEqual([6074, 3432]);
    expect(terrariumTileXY(-33.87, 151.21, 13)).toEqual([7536, 4915]);
  });

  /**
   * B4391 按能力迁移：生产路径从"三镜像**串行**轮询"改成"**并行取首成功**"
   * （串行把同一段时间叠 3 次：单镜像 2–3s ⇒ 8–14s）。注入的 loader 只有一份，
   * 因此这里**只应被调用一次** —— 本锁原来的"前两镜像失败、第三成功"无法再表达。
   * 保留的原意：①主源 503 ⇒ 兜底可用（`source=terrarium`、`cache=fallback`）；
   * ②镜像清单**第一项仍是 path-style**（B1000 清单顺序未变）。
   */
  it('② Open-Meteo HTTP 503 → terrarium 兜底 200（source=terrarium；镜像清单首项不变）', async () => {
    setTileOutboundForTest(async () => new Response('upstream down', { status: 503 }) as never);
    const calls: string[] = [];
    setTerrariumLoaderForTest(async (url: string) => {
      calls.push(url);
      return { w: 256, h: 256, data: new Int16Array(256 * 256).fill(500) };
    });
    const resp = await postElevation([40.0], [116.0]);
    expect(resp.status).toBe(200);
    const j = (await resp.json()) as { elevation: number[]; source: string; cache: string };
    expect(j.elevation).toEqual([500]);
    expect(j.source).toBe('terrarium');
    expect(j.cache).toBe('fallback');
    expect(calls.length).toBe(1);   // 注入 loader 只有一份（不乘 3）
    expect(calls[0]).toContain('https://s3.amazonaws.com/elevation-tiles-prod/terrarium/13/');
  });

  it('③ Open-Meteo 超时/网络异常 → 兜底 200（负缓存被置位后下次直接兜底）', async () => {
    setTileOutboundForTest(async () => {
      throw new Error('fetch failed');
    });
    setTerrariumLoaderForTest(async () => ({
      w: 256, h: 256, data: new Int16Array(256 * 256).fill(1234),
    }));
    const r1 = await postElevation([45.0], [120.0]);
    expect(r1.status).toBe(200);
    const j1 = (await r1.json()) as { source: string };
    expect(j1.source).toBe('terrarium');
    // 第二次：负缓存冷却中 → 兜底路径仍 200（重试风暴吸收语义）
    // B3626：第一次兜底成功会写进点缓存 → 这里先清空，才测得到"冷却期的兜底路径"；
    // 真实行为是缓存先答（更快），两条路径都在锁覆盖范围内（见 b3626 锁6/锁7）
    elevationCache.clear();
    const r2 = await postElevation([45.0], [120.0]);
    expect(r2.status).toBe(200);
    const j2 = (await r2.json()) as { cache: string };
    expect(j2.cache).toBe('fallback');
  });

  it('④ Open-Meteo 与 terrarium 全败 → 502 穿透', async () => {
    setTileOutboundForTest(async () => new Response('down', { status: 500 }) as never);
    setTerrariumLoaderForTest(async () => null);
    const resp = await postElevation([40.0], [116.0]);
    expect(resp.status).toBe(502);
  });

  it('⑤ Open-Meteo 成功 → 不触发 terrarium（兜底零出站）', async () => {
    setTileOutboundForTest(async () =>
      new Response(JSON.stringify({ elevation: [777] }), { status: 200 }) as never);
    let terrariumCalls = 0;
    setTerrariumLoaderForTest(async () => {
      terrariumCalls++;
      return null;
    });
    const resp = await postElevation([40.0], [116.0]);
    expect(resp.status).toBe(200);
    const j = (await resp.json()) as { elevation: number[] };
    expect(j.elevation).toEqual([777]);
    expect(terrariumCalls).toBe(0);
  });
});
