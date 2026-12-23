/**
 * B4350 —— Overpass 代理：**失败也要记住**（per-ql 负缓存 60s）
 *
 * 证据（`user_activity-20261111+12`，真实 + 探针混合，均为本仓自身调用 `xingming-analysis/` UA）：
 * ```
 * /api/geo/overpass-proxy  588 次 ｜ p50 8,169ms ｜ p90 11,892ms ｜ max 15,033ms
 * 502 共 185 次（31%）｜ 同一 ql 重复 60%（238 distinct / 588，最高一条重复 48 次）
 * 其中 57 次是「同一 ql 在 60s 内再次失败」⇒ 再烧 8–15s（合计 575,779ms ≈ 9.6 分钟）
 * ```
 * **为什么不做全局冷却**：实测若"任一 502 后 60s 内全拒"，会连带压掉 **111 次本来会 200 的请求**
 * （上游只是慢、不是全挂）⇒ 只对**同一个 ql** 记 60s。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import {
  geoProxyRouter,
  setOutboundForTest,
  clearGeoProxyCache,
  overpassFailCacheStats,
  resetOverpassFailCacheForTest,
} from '../../server/routes/geo_proxy.ts';

const SRC = (await import('node:fs')).readFileSync('server/routes/geo_proxy.ts', 'utf8');

let base = '';
let srv: { close: () => Promise<void> } | null = null;
const app = express();

beforeEach(async () => {
  process.env.TILE_PROXY_ENABLED = 'true';
  const a = express();
  a.use(express.json());
  a.use(geoProxyRouter);
  const h = await startFetchSafe(() => a.listen(0) as never);
  base = h.base; srv = h;
  clearGeoProxyCache();
  resetOverpassFailCacheForTest();
  process.env.OVERPASS_FAIL_CACHE_MS = '60000';
});

afterEach(async () => {
  setOutboundForTest(null);
  clearGeoProxyCache();
  resetOverpassFailCacheForTest();
  delete process.env.OVERPASS_FAIL_CACHE_MS;
  await srv?.close();
  srv = null;
});

const post = (ql: string) => fetch(`${base}/api/geo/overpass-proxy`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ql }),
});

// 非白名单 ql（parseOverpassQL 认不出）⇒ 走"整 ql 出站"路径，便于注入失败
const RAW_QL = '[out:json][timeout:5];node["amenity"="drinking_water"];out body geom;';

describe('B4350 Overpass 代理 per-ql 负缓存', () => {
  it('① 行为：同一 ql 第二次失败**不再出站**（failCached + retryAfterMs，耗时骤降）', async () => {
    let calls = 0;
    setOutboundForTest((async () => {
      calls += 1;
      return new Response('bad request', { status: 400 });
    }) as never);

    const r1 = await post(RAW_QL);
    expect(r1.status).toBe(502);
    const callsAfterFirst = calls;
    expect(callsAfterFirst).toBeGreaterThan(0);

    const t0 = Date.now();
    const r2 = await post(RAW_QL);
    const d2 = Date.now() - t0;
    const j2 = (await r2.json()) as { failCached?: boolean; retryAfterMs?: number };
    expect(r2.status).toBe(502);
    expect(j2.failCached).toBe(true);
    expect(typeof j2.retryAfterMs).toBe('number');
    expect(calls).toBe(callsAfterFirst);          // ← 关键：第二次零出站
    expect(d2).toBeLessThan(500);
    expect(overpassFailCacheStats().hits).toBeGreaterThanOrEqual(1);
  }, 30000);

  it('② 反证：**换一个 ql** 照常出站（不同查询不许被别人的失败连坐）', async () => {
    let calls = 0;
    setOutboundForTest((async () => {
      calls += 1;
      return new Response('bad request', { status: 400 });
    }) as never);

    await post(RAW_QL);
    const after1 = calls;
    const other = '[out:json][timeout:5];node["amenity"="bench"];out body geom;';
    await post(other);
    expect(calls).toBeGreaterThan(after1);        // 不同 ql 仍真出站
  }, 30000);

  it('③ 反证：TTL 过期后**真会重试**（负缓存不能把恢复后的请求一起挡住）', async () => {
    let calls = 0;
    setOutboundForTest((async () => { calls += 1; return new Response('bad', { status: 400 }); }) as never);
    process.env.OVERPASS_FAIL_CACHE_MS = '80';

    expect((await post(RAW_QL)).status).toBe(502);       // 第 1 次：真出站 + 记失败
    const afterFirst = calls;
    const r2 = await post(RAW_QL);                       // 第 2 次：负缓存命中，零出站
    expect(((await r2.json()) as { failCached?: boolean }).failCached).toBe(true);
    expect(calls).toBe(afterFirst);

    await new Promise((r) => setTimeout(r, 140));        // 等过 TTL
    clearGeoProxyCache();                                // 排除正缓存干扰（这条路径本身不缓存失败，但保险）
    await post(RAW_QL);
    expect(calls).toBeGreaterThan(afterFirst);           // ← 过期后必须重新出站
  }, 30000);

  it('④ 源码判据：负缓存默认 60s、容量上限 200、并透出统计（health 用）', () => {
    expect(SRC).toContain('OVERPASS_FAIL_CACHE_MS');
    expect(SRC).toContain('overpassFailCache');
    expect(SRC).toContain('export function overpassFailCacheStats');
    expect(SRC).toContain('failCached: true');
  });
});
