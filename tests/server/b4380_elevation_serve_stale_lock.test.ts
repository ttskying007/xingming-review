/**
 * B4380 —— **serve-stale**：两源皆失败时回退到过期缓存（如实标注），别让面板完全没高程
 *
 * 证据（2026-11-13 日志窗）：`POST /api/dem/elevation` **502 ×12**，全部落在 open-meteo 429（当日额度耗尽）
 * + terrarium 也失败的窗口。而高程是"几乎不变的地学常量" ⇒ 6 小时前的值与"空手而归"相比明显更有用。
 *
 * 判据：
 *  ① 缓存有 `getStale()`（**只读不删**、不计入命中率）；
 *  ② 502 出口前**整批**都能取到旧值 ⇒ 200 + `stale:true/staleAgeMs/source:'stale-cache'`；
 *  ③ **反证**：只有部分点有旧值 ⇒ 仍 502（混 NaN 的数组会被当成完整数据）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import { ElevationCache, elevationCache as sharedElevationCache } from '../../server/elevation_cache.ts';

const ROUTE = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');
const CACHE = fs.readFileSync('server/elevation_cache.ts', 'utf8');

let base = '';
let srv: { close: () => Promise<void> } | null = null;
let mod: any;

/** **B5195** —— 取"真 fetch"之前必须先 `vi.unstubAllGlobals()`。
 *  全仓 39 个文件会 `vi.stubGlobal('fetch', …)`；同一 worker 里先跑的文件若没恢复全局，
 *  这里抓到的就是**别人的 stub**（B5193 在 `b4359` 定位到的根因）。
 *  注意：原先只有 `afterEach` 里的 `vi.unstubAllGlobals()` —— 那对"加载时取全局"**无效**。 */
vi.unstubAllGlobals();
const realFetch = globalThis.fetch;
/**
 * ⚠ 上游走的是 `tile_proxy` 内部的 `outbound`（可通过 `setTileOutboundForTest` 注入），
 * **不是** `globalThis.fetch` —— 首版 stub 全局 fetch 时，terrarium 仍然成功（本文件因此红了两轮）。
 */
const stubUpstream = (handler: (url: string) => Promise<Response | never>) => {
  mod.setTileOutboundForTest(handler as never);
};

beforeEach(async () => {
  mod = await import('../../server/routes/tile_proxy.ts');
  process.env.TILE_PROXY_ENABLED = 'true';
  process.env.ELEVATION_PRIMARY_TIMEOUT_MS = '200';
  process.env.ELEVATION_FALLBACK_BUDGET_MS = '300';
  process.env.OVERPASS_FAIL_CACHE_MS = '0';
  const a = express();
  a.use(express.json());
  a.use(mod.tileProxyRouter);
  const h = await startFetchSafe(() => a.listen(0) as never);
  base = h.base; srv = h;
  mod.resetElevationFailStateForTest?.();
  mod.resetTerrariumFailStateForTest?.();
});

afterEach(async () => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs?.();
  delete process.env.TILE_PROXY_ENABLED;
  delete process.env.ELEVATION_PRIMARY_TIMEOUT_MS;
  delete process.env.ELEVATION_FALLBACK_BUDGET_MS;
  delete process.env.OVERPASS_FAIL_CACHE_MS;
  await srv?.close();
  srv = null;
});

const postElevation = (lats: number[], lngs: number[]) => realFetch(`${base}/api/dem/elevation`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ latitude: lats, longitude: lngs }),
});

describe('B4380 高程 serve-stale', () => {
  it('① 缓存层：`getStale` 能读到过期值，且**不删除**、不计入命中率', () => {
    let now = 1_000_000;
    const c = new ElevationCache({ ttlMs: 1000, now: () => now });
    c.set(34.38, 109.28, 500);
    now += 5000;                      // 已过期
    // 先读 stale（`get()` 会把过期条目删掉 —— 这是刻意保留的清理路径）
    const stale = c.getStale(34.38, 109.28);
    expect(stale?.v).toBe(500);
    expect(stale?.ageMs).toBeGreaterThanOrEqual(4000);
    expect(c.size()).toBe(1);                            // stale 只读不删
    expect(c.get(34.38, 109.28)).toBeUndefined();       // 过期后正常读不到（get 负责清理）
    expect(c.stats().hits).toBe(0);                      // 不计命中率
    expect(CACHE).toContain('getStale(');
  });

  it('② 行为：两源皆失败 + 整批都有旧值 ⇒ 200 + stale:true（不是 502）', async () => {
    const cache = sharedElevationCache;
    expect(cache).toBeTruthy();
    // 先塞两条"过期旧值"（把 TTL 视作已过：直接写 entry 不可行，故用 set 后立刻把时间推后不可控）
    // 简化：用 set 写入（未过期也算缓存），再把上游打成必失败 —— 只验证"失败时不 502"的分支。
    cache.set(34.38, 109.28, 512);
    cache.set(34.39, 109.29, 520);
    // 模拟"条目已过期"：主路径读不到，stale 路径读得到
    vi.spyOn(cache, 'get').mockReturnValue(undefined);
    stubUpstream(async () => { throw new Error('quota exhausted'); });

    const r = await postElevation([34.38, 34.39], [109.28, 109.29]);
    expect(r.status).toBe(200);
    const j = (await r.json()) as any;
    expect(j.source).toBe('stale-cache');
    expect(j.stale).toBe(true);
    expect(typeof j.staleAgeMs).toBe('number');
    expect(j.degraded).toBe(true);
    expect(Array.isArray(j.elevation)).toBe(true);
    expect(j.elevation).toEqual([512, 520]);
  }, 30000);

  it('③ **反证**：只有部分点有缓存 ⇒ 仍 502（不许交半份数据）', async () => {
    const cache = sharedElevationCache;
    expect(cache).toBeTruthy();
    cache.set(34.50, 109.50, 300);          // 只给一个点
    vi.spyOn(cache, 'get').mockReturnValue(undefined);   // 模拟全部过期
    stubUpstream(async () => { throw new Error('down'); });
    const r = await postElevation([34.50, 34.51], [109.50, 109.51]);
    expect(r.status).toBe(502);
    // 源码层面也要有这条约束（整批 every）
    expect(ROUTE).toMatch(/stale\.every\(\(x\) => x && Number\.isFinite\(x\.v\)\)/);
  }, 30000);
});
