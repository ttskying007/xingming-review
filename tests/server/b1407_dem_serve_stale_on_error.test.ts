/**
 * B1407 serve-stale-on-error：DEM 上游全败时回退过期落盘缓存（DEM 静态地形，过期可安全复用）。
 * 日志实录 20260919-22：POST /api/dem/elevation + GET /api/dem/copernicus 共 49×502，
 * prod_server_err 「Copernicus 读取异常: fetch failed」；同 key 过期缓存此前被 TTL 丢弃。
 * 响应以 cache:'stale' 诚实标注；无缓存可用时维持 502（不掩盖真实失败）。
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import type { AddressInfo } from 'net';
import {
  demRouter,
  setTiffLoaderForTest,
  setDemCacheDirForTest,
  setRetryDelaysForTest,
  clearDemCacheForTest,
  stopDemSweepTimer,
  demCacheKeyFor,
  loadDemCacheForTest,
} from '../../server/routes/dem_proxy';

const REQ = { west: 100, south: 30, east: 100.05, north: 30.05, width: 16, height: 16 };

const staleElevations = (n: number) => Array.from({ length: n }, (_, i) => 100 + i * 0.5);

function computeKey() {
  const midLat = (REQ.south + REQ.north) / 2;
  const metersPerDegLng = 111000 * Math.cos((midLat * Math.PI) / 180);
  const resolution = Math.round(((REQ.east - REQ.west) * metersPerDegLng) / REQ.width);
  const key = demCacheKeyFor(REQ.west, REQ.south, REQ.east, REQ.north, resolution, REQ.width, REQ.height);
  return { key, resolution };
}

function writeCacheFile(ts: number) {
  const { key, resolution } = computeKey();
  const file = {
    bbox: [REQ.west, REQ.south, REQ.east, REQ.north] as [number, number, number, number],
    width: REQ.width,
    height: REQ.height,
    resolution,
    elevations: staleElevations(REQ.width * REQ.height),
    ts,
  };
  fs.writeFileSync(path.join(tmpDir!, `${key}.json`), JSON.stringify(file));
  return key;
}

let tmpDir: string | null = null;

beforeAll(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b1407-dem-'));
  setDemCacheDirForTest(tmpDir);
  setRetryDelaysForTest([0, 0]);
});

afterAll(() => {
  clearDemCacheForTest();
  stopDemSweepTimer();
  if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
});

async function withServer(fn: (base: string) => Promise<void>) {
  const app = express();
  app.use(demRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    srv.close();
  }
}

describe('B1407 loadDemCacheForTest：TTL 与 allowStale 语义', () => {
  it('TTL 过期：默认视为 miss（null）；allowStale=true 复用（DEM 静态）', () => {
    const key = writeCacheFile(Date.now() - 40 * 24 * 3600 * 1000);
    expect(loadDemCacheForTest(key, false)).toBeNull();
    const stale = loadDemCacheForTest(key, true);
    expect(stale).not.toBeNull();
    expect(stale!.elevations).toHaveLength(REQ.width * REQ.height);
  });

  it('未过期缓存：两种模式均命中', () => {
    const key = writeCacheFile(Date.now());
    expect(loadDemCacheForTest(key, false)).not.toBeNull();
    expect(loadDemCacheForTest(key, true)).not.toBeNull();
  });
});

describe('B1407 copernicus 端点 serve-stale 行为', () => {
  it('上游全败 + 有过期缓存 → 200 + cache:"stale"（替代 502）', async () => {
    writeCacheFile(Date.now() - 40 * 24 * 3600 * 1000);
    setTiffLoaderForTest((() => {
      throw new Error('fetch failed');
    }) as unknown as never);
    await withServer(async base => {
      const q = `west=${REQ.west}&south=${REQ.south}&east=${REQ.east}&north=${REQ.north}&width=${REQ.width}&height=${REQ.height}`;
      const res = await fetch(`${base}/api/dem/copernicus?${q}`);
      expect(res.status).toBe(200);
      const body = (await res.json()) as { ok: boolean; cache: string; elevations: number[]; validRate: number };
      expect(body.ok).toBe(true);
      expect(body.cache).toBe('stale');
      expect(body.elevations).toHaveLength(REQ.width * REQ.height);
      expect(body.validRate).toBeGreaterThan(0);
    });
  });

  it('上游全败 + 无任何缓存 → 维持 502（不掩盖真实失败）', async () => {
    setTiffLoaderForTest((() => {
      throw new Error('fetch failed');
    }) as unknown as never);
    await withServer(async base => {
      const q = `west=101&south=31&east=101.05&north=31.05&width=${REQ.width}&height=${REQ.height}`;
      const res = await fetch(`${base}/api/dem/copernicus?${q}`);
      expect(res.status).toBe(502);
      const body = (await res.json()) as { ok: boolean };
      expect(body.ok).toBe(false);
    });
  });

  it('源码锁：serveStale 同时接线于 tileData 全败分支与 catch 异常分支', () => {
    const src = fs.readFileSync(resolve_src(), 'utf-8');
    expect(src).toContain('const serveStale = (): boolean => {');
    expect(src).toContain('if (serveStale()) return;');
    expect(src).toContain("cache: 'stale'");
    expect(src).toContain('function loadDemCache(key: string, allowStale = false)');
    expect(src).toContain('loadDemCacheForTest');
  });
});

function resolve_src() {
  return path.resolve(__dirname, '../../server/routes/dem_proxy.ts');
}
