/**
 * B4356 —— **半开探测**：B4350 的 per-ql 负缓存不许把"整次分析的水系"锁死 60s
 *
 * 现场（2026-11-13 00:0x，部署后 3D 自证复验）：`waterRenderPaths` 只有 **1**（基线 **82**），
 * 而紧接着直接跑分析又拿到 **82（osm 104 体）** ⇒ 那次 3D 会话的 OSM 水系查询**命中了负缓存**，
 * 整次分析退回"DEM 推演水 1 条"；用户在 60s 窗口内重试也会一样拿不到水。
 *
 * 处置：负缓存保留（挡住"同一问题问两遍"的 8–15s），但每 `OVERPASS_FAIL_PROBE_MS`（默认 **20s**）
 * 允许**一次**真探测；成功即清记录 ⇒ 最坏情况从"60 秒过期失败"降到"20 秒"。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import {
  geoProxyRouter,
  setOutboundForTest,
  clearGeoProxyCache,
  overpassFailCacheStats,
  resetOverpassFailCacheForTest,
  resetOverpassChannelForTest,
} from '../../server/routes/geo_proxy.ts';

const SRC = fs.readFileSync('server/routes/geo_proxy.ts', 'utf8');
const RAW_QL = '[out:json][timeout:5];node["amenity"="drinking_water"];out body geom;';

let base = '';
let srv: { close: () => Promise<void> } | null = null;

beforeEach(async () => {
  const a = express();
  a.use(express.json());
  a.use(geoProxyRouter);
  const h = await startFetchSafe(() => a.listen(0) as never);
  base = h.base;
  srv = h;
  clearGeoProxyCache();
  resetOverpassFailCacheForTest();
  resetOverpassChannelForTest();
  process.env.OVERPASS_FAIL_CACHE_MS = '60000';
  process.env.OVERPASS_FAIL_PROBE_MS = '50';       // 短探测间隔，便于测"半开"
});

afterEach(async () => {
  setOutboundForTest(null);
  clearGeoProxyCache();
  resetOverpassFailCacheForTest();
  resetOverpassChannelForTest();
  delete process.env.OVERPASS_FAIL_CACHE_MS;
  delete process.env.OVERPASS_FAIL_PROBE_MS;
  await srv?.close();
  srv = null;
});

const post = (ql: string) => fetch(`${base}/api/geo/overpass-proxy`, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ql }),
});

describe('B4356 负缓存半开探测', () => {
  it('① 行为：失败后立刻重试仍走缓存（failCached），但过了探测间隔会**真的重试一次**', async () => {
    let calls = 0;
    // B4359：用 **query 类失败**（全 4xx + 合法 JSON）——否则"网络错误"会先触发通道级冷却，
    // 测不到 per-ql 负缓存这条路径（本锁的对象）。
    setOutboundForTest((async () => { calls += 1; return new Response(JSON.stringify({ remark: 'bad query' }), { status: 400, headers: { 'content-type': 'application/json' } }); }) as never);

    /**
     * B5135 —— **不许靠 `sleep(90)` 越过 50ms 探测窗口**。
     *
     * 实测（整片并行跑）：这一条在 278ms 内报 `expected undefined to be true` ——
     * 第 1 次失败与第 2 次请求之间被调度拖过了 50ms ⇒ 半开直接放行 ⇒ 响应里没有 `failCached`。
     * 那不是引擎行为变了，是**测试把判据押在墙钟上**（B4429 同族）。
     * 现：`overpassFailProbeMs()` 是**每次请求现读 env**，所以把"窗口"变成参数：
     *   ① 探测间隔调成 10 分钟 ⇒ 立刻重试**必须**命中负缓存（零出站、零 sleep）；
     *   ② 探测间隔调成 0 ⇒ 下一次**必须**真出站（半开）。
     */
    process.env.OVERPASS_FAIL_PROBE_MS = '600000';
    expect((await post(RAW_QL)).status).toBe(502);       // 第 1 次：真出站 + 记失败
    const afterFirst = calls;
    const r2 = await post(RAW_QL);
    expect(((await r2.json()) as { failCached?: boolean }).failCached).toBe(true);
    expect(calls).toBe(afterFirst);                       // 立刻重试：零出站

    process.env.OVERPASS_FAIL_PROBE_MS = '0';             // 探测间隔归零 = "已过窗口"
    await post(RAW_QL);
    expect(calls).toBeGreaterThan(afterFirst);            // ← 半开：真的又出站了
    expect(overpassFailCacheStats().probes).toBeGreaterThanOrEqual(1);
  }, 30000);

  it('② 反证：探测成功即清记录（下一跳不再 failCached）', async () => {
    let fail = true;
    setOutboundForTest((async () => (fail
      ? new Response(JSON.stringify({ remark: 'bad query' }), { status: 400, headers: { 'content-type': 'application/json' } })
      : new Response(JSON.stringify({ elements: [] }), { status: 200, headers: { 'content-type': 'application/json' } }))) as never);

    process.env.OVERPASS_FAIL_PROBE_MS = '600000';       // B5135：同上，不靠 sleep 越窗口
    expect((await post(RAW_QL)).status).toBe(502);
    process.env.OVERPASS_FAIL_PROBE_MS = '0';
    fail = false;
    const probe = await post(RAW_QL);
    expect(probe.status).toBe(200);                       // 半开探测成功
    const after = await post(RAW_QL);
    const j = (await after.json()) as { failCached?: boolean };
    expect(j.failCached ?? false).toBe(false);            // 记录已清
  }, 30000);

  it('③ 统计与源码：probeMs 透出（health 用），默认 20s', () => {
    const st = overpassFailCacheStats();
    expect(typeof st.probeMs).toBe('number');
    expect(SRC).toContain('OVERPASS_FAIL_PROBE_MS');
    expect(SRC).toMatch(/OVERPASS_FAIL_PROBE_MS \?\? 20_000/);
    expect(SRC).toContain('overpassFailProbes');
  });
});
