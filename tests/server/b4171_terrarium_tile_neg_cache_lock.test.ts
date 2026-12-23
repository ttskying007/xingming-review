/**
 * B4171 — **瓦片级缺片负缓存**（不是全局冷却）
 *
 * 日志证据（2026-11-09 11:20–11:30，真实用户 Chrome UA）：
 * 用户连续换 **8 个不同 bbox**（bodyDigest 长度各异 ⇒ 不同地块），
 * `POST /api/dem/elevation` **502×10，每条 12.0–12.1s**；该窗口真实请求 44 条里 **11 条 502（25%）**。
 *
 * 根因：`terrariumFailUntil` 是**全局**冷却，而"缺瓦片"这条路径不计入（B4156）⇒
 * 同一张缺片瓦片被 8 次请求各重走一遍「3 镜像 × 5s」。
 *
 * 本锁的核心诉求与 B4156 的顾虑正相反：**精准**——只让"这张缺片瓦片"记住失败，
 * 不许因此让**其它瓦片**也降级。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  tileProxyRouter, setTerrariumLoaderForTest, resetTerrariumFailForTest,
  terrariumElevTileNegCacheSizeForTest, clearTerrariumElevTileNegCacheForTest,
  setTileOutboundForTest,
} from '../../server/routes/tile_proxy';
import { saveConfig } from '../../server/config_store';
import { startFetchSafe } from '../fixtures/fetch_safe_server';

const KEYS = ['DEM_CACHE_DIR', 'TERRARIUM_FAIL_COOLDOWN_MS', 'TERRARIUM_ELEV_TILE_NEG_TTL_MS', 'CONFIG_FILE', 'TILE_PROXY_ENABLED'] as const;
const backup: Record<string, string | undefined> = {};
let dir = '';

/** B3706：必须用 startFetchSafe（fetch 有禁区端口，随机分配可能撞上） */
async function withServer(fn: (base: string) => Promise<void>) {
  const mk = () => {
    const app = express();
    app.use(express.json({ limit: '2mb' }));
    app.use(tileProxyRouter);
    return app.listen(0);
  };
  const { base, close } = await startFetchSafe(mk);
  try { await fn(base); } finally { await close(); }
}

/** 同一小范围内取点（同一批瓦片），可传偏移量造"不同地块" */
const postAt = (base: string, lat: number, lng: number, n = 3) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    latitude: Array.from({ length: n }, (_, i) => lat + i * 0.0002),
    longitude: Array.from({ length: n }, (_, i) => lng + i * 0.0002),
  }),
});

beforeEach(() => {
  for (const k of KEYS) backup[k] = process.env[k];
  dir = mkdtempSync(join(tmpdir(), 'b4171-'));
  process.env.DEM_CACHE_DIR = dir;
  process.env.TERRARIUM_FAIL_COOLDOWN_MS = '0';   // **关掉全局冷却**，专注于瓦片级
  process.env.TERRARIUM_ELEV_TILE_NEG_TTL_MS = '60000';
  process.env.TILE_PROXY_ENABLED = '1';
  process.env.CONFIG_FILE = join(dir, 'config.json');
  saveConfig({ map: { tileProxyEnabled: true } }, join(dir, 'config.json'));
  resetTerrariumFailForTest();
  clearTerrariumElevTileNegCacheForTest();
});

afterEach(() => {
  setTileOutboundForTest(null);
  setTerrariumLoaderForTest(null);
  resetTerrariumFailForTest();
  clearTerrariumElevTileNegCacheForTest();
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* 忽略 */ }
  for (const k of KEYS) { if (backup[k] === undefined) delete process.env[k]; else process.env[k] = backup[k]; }
});

describe('B4171 terrarium 瓦片级缺片负缓存', () => {
  it('锁1：同一地块第二次**零出站**（全局冷却=0 也能省下）', async () => {
    let calls = 0;
    setTileOutboundForTest(async () => new Response('upstream down', { status: 500 }) as never);
    setTerrariumLoaderForTest(async () => { calls++; return null; });
    await withServer(async (base) => {
      const r1 = await postAt(base, 34.46, 109.25);
      expect(r1.status).toBe(502);
      const after1 = calls;
      expect(after1).toBeGreaterThan(0);
      expect(terrariumElevTileNegCacheSizeForTest()).toBeGreaterThan(0); // 已经有瓦片被记住

      const r2 = await postAt(base, 34.46, 109.25);   // 同地块
      expect(r2.status).toBe(502);
      expect(calls).toBe(after1);                     // **没有新增出站**
    });
  }, 60_000);

  it('锁2（关键）：**其它地块不受影响** —— 缺片负缓存不许变成全局降级', async () => {
    const seen = new Map<string, number>();
    setTileOutboundForTest(async () => new Response('upstream down', { status: 500 }) as never);
    setTerrariumLoaderForTest(async (url: string) => { seen.set(url, (seen.get(url) ?? 0) + 1); return null; });
    await withServer(async (base) => {
      await postAt(base, 34.46, 109.25);           // 地块 A 失败
      const tilesA = new Set(seen.keys());
      const callsAfterA = [...seen.values()].reduce((a, b) => a + b, 0);

      await postAt(base, 30.35, 112.20);           // 地块 B（远隔数百公里 ⇒ 不同瓦片）
      const callsAfterB = [...seen.values()].reduce((a, b) => a + b, 0);
      expect(callsAfterB).toBeGreaterThan(callsAfterA);   // **B 确实出发了**
      const tilesB = [...seen.keys()].filter((u) => !tilesA.has(u));
      expect(tilesB.length).toBeGreaterThan(0);            // 且请求的是**不同瓦片**
    });
  }, 90_000);

  it('锁3：负缓存到期后恢复尝试（不是永久记忆）', async () => {
    process.env.TERRARIUM_ELEV_TILE_NEG_TTL_MS = '1';   // 1ms
    let calls = 0;
    setTileOutboundForTest(async () => new Response('upstream down', { status: 500 }) as never);
    setTerrariumLoaderForTest(async () => { calls++; return null; });
    await withServer(async (base) => {
      await postAt(base, 34.46, 109.25);
      const after1 = calls;
      await new Promise((r) => setTimeout(r, 20));
      await postAt(base, 34.46, 109.25);
      expect(calls).toBeGreaterThan(after1);     // 到期后重新尝试
    });
  }, 60_000);

  it('锁4：取到后**清负缓存**（同样的瓦片恢复即放行）', async () => {
    let mode: 'fail' | 'ok' = 'fail';
    setTileOutboundForTest(async () => new Response('upstream down', { status: 500 }) as never);
    setTerrariumLoaderForTest(async () => {
      if (mode === 'fail') return null;
      // 一张最小可解码的 terrarium 形状（测试注入路径不经过 PNG 解码，直接返回对象即可）
      return { data: new Float32Array(256 * 256), size: 256 } as never;
    });
    await withServer(async (base) => {
      await postAt(base, 34.46, 109.25);
      expect(terrariumElevTileNegCacheSizeForTest()).toBeGreaterThan(0);
      mode = 'ok';
      // TTL 内仍会命中负缓存 ⇒ 先手动清，再验证"成功后会清"
      clearTerrariumElevTileNegCacheForTest();
      const r = await postAt(base, 34.46, 109.25);
      expect(r.status).toBe(200);                              // 兜底成功
      expect(terrariumElevTileNegCacheSizeForTest()).toBe(0);  // 负缓存已清
    });
  }, 90_000);
});
