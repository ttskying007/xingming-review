/**
 * B4389 —— 两源皆败时，**新点位**也能给出高程（最近邻旧值 + 明示偏移）
 *
 * 证据（`user_activity-20261113`）：`POST /api/dem/elevation` **196 次失败**、**p50 = 12,009ms**
 * （＝兜底宽预算，整轮白等）；B4380 的 serve-stale 要求"每个点都有**同坐标**旧值"，
 * 而用户换地块/拖地图后点位是新的 ⇒ 照样 502。
 *
 * 处置：`ElevationCache.getNearest(lat,lng,maxM=300)`；502 出口前若**整批**都能在 300m 内找到旧值
 * ⇒ 200 `source:'nearest-cache', approx:true, nearestDistanceM, staleAgeMs, degraded:true`；
 * 客户端把 `approx` 变成用户可见 warning（「按 Nm 内最近缓存点近似」）。
 *
 * 判据：
 *  ① 邻居命中 ⇒ 200 + `approx`；**反证**：邻居在 300m 外 ⇒ 仍 502（近似不许无限放宽）；
 *  ② 部分点无邻居 ⇒ 仍 502（不许混着 NaN 冒充完整数据）；
 *  ③ `getNearest` 纯函数行为：距离/年龄如实，按最近取；
 *  ④ 客户端：`approx` 必须进 `metadata.warning`，且**优先于**普通 stale 文案。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

const CLIENT = fs.readFileSync('src/engine/fengshui/dem_client.ts', 'utf8');
let base = '';
let srv: { close: () => Promise<void> } | null = null;
let mod: any;

beforeEach(async () => {
  vi.resetModules();
  process.env.ELEVATION_NEAREST_MAX_M = '300';
  process.env.ELEVATION_PRIMARY_TIMEOUT_MS = '120';
  process.env.ELEVATION_FALLBACK_BUDGET_MS = '200';
  process.env.ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS = '250';
  process.env.TERRARIUM_FAIL_COOLDOWN_MS = '0';
  mod = await import('../../server/routes/tile_proxy.ts');
  mod.setTileOutboundForTest(async () => { throw new Error('EOUTBOUND (drill)'); });  // 两源皆败
  const a = express();
  a.use(express.json());
  a.use(mod.tileProxyRouter);
  const h = await startFetchSafe(() => a.listen(0) as never);
  base = h.base; srv = h;
});

afterEach(async () => {
  mod?.setTileOutboundForTest?.(null);
  await srv?.close(); srv = null;
  delete process.env.ELEVATION_NEAREST_MAX_M;
  delete process.env.ELEVATION_PRIMARY_TIMEOUT_MS;
  delete process.env.ELEVATION_FALLBACK_BUDGET_MS;
  delete process.env.ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS;
  delete process.env.TERRARIUM_FAIL_COOLDOWN_MS;
});

const post = (latitude: number[], longitude: number[]) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-probe': '1' },
  body: JSON.stringify({ latitude, longitude }),
});

describe('B4389 高程最近邻兜底', () => {
  it('③ getNearest 纯函数：只认 maxMeters 内的最近一条，距离/年龄如实', async () => {
    const { ElevationCache } = await import('../../server/elevation_cache.ts');
    let now = 1_000_000;
    const c = new ElevationCache({ ttlMs: 1000, now: () => now });
    c.set(30.0, 120.0, 500);
    c.set(30.0, 120.0005, 520);      // ≈48m 东
    // 取"最近的那条"：查询点靠近第二条(≈4m)，就应拿到 520；靠近第一条则拿 500
    const near2 = c.getNearest(30.0, 120.00045, 300)!;
    expect(near2.v).toBe(520);
    expect(near2.distanceM).toBeGreaterThan(0);
    expect(near2.distanceM).toBeLessThan(15);
    expect(c.getNearest(30.0, 120.00002, 300)!.v).toBe(500);
    expect(c.getNearest(30.01, 120.0, 300)).toBeUndefined();   // ≈1.1km 外
    now += 5000;
    expect(c.getNearest(30.0, 120.0, 300)!.ageMs).toBeGreaterThan(3000);
  });

  it('① 两源皆败 + 300m 内有旧值 ⇒ 200 approx；② 只有部分点有 ⇒ 仍 502', async () => {
    // 先"植入"一条缓存（走 `set` 接口，模拟用户之前访问过附近点位）
    mod.elevationCacheForTest?.()?.set(29.5, 121.5, 777);
    const cache = mod.elevationCacheForTest?.();
    if (!cache) throw new Error('缺失 elevationCacheForTest 测试出口');

    // 邻居点（约 50m 外）
    const r1 = await post([29.50045], [121.5]);
    expect(r1.status).toBe(200);
    const j1 = (await r1.json()) as any;
    expect(j1.approx).toBe(true);
    expect(j1.source).toBe('nearest-cache');
    expect(j1.nearestDistanceM).toBeGreaterThan(0);
    expect(j1.nearestDistanceM).toBeLessThanOrEqual(300);
    expect(j1.elevation[0]).toBe(777);
    expect(j1.degraded).toBe(true);
    expect(String(j1.degradedReason)).toContain('近似');

    // 反证 A：超出 300m ⇒ 502
    const r2 = await post([29.55], [121.5]);
    expect(r2.status).toBe(502);

    // 反证 B：整批里有一个点没邻居 ⇒ 502（不许混 NaN）
    const r3 = await post([29.50045, 29.55], [121.5, 121.5]);
    expect(r3.status).toBe(502);
  }, 30000);

  it('④ 客户端：approx 必须进 metadata.warning，且优先于普通 stale 文案（B4390 后由纯函数负责）', () => {
    // 解析仍在 fetchFromOpenMeteo 内
    expect(CLIENT).toContain('json?.approx === true');
    expect(CLIENT).toContain('approxDistanceMax');
    expect(CLIENT).toContain('approxServed, approxDistanceMax');
    // 文案与优先顺序在纯函数里 —— 行为由 `tests/engine/b4390_*` 逐条断言
    const iApprox = CLIENT.indexOf('if (input.approxServed) {');
    const iStale = CLIENT.indexOf('} else if (input.staleServed) {');
    expect(iApprox).toBeGreaterThan(0);
    expect(iStale).toBeGreaterThan(iApprox);
    expect(CLIENT).toContain('rateLimited || staleServed || approxServed');
  });
});
