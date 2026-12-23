/**
 * B4349 —— 高程 502 的代价：**预算耗尽不进冷却 ⇒ 每个请求都重烧满 12s**
 *
 * 证据（`server/data/user_activity-20261112.jsonl`，真实用户）：
 *   `POST /api/dem/elevation` 当日 **1,586 次，156 次 502（9.8%）**；
 *   **失败 p50 = 12,009ms**（＝`ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS` 的宽预算），**成功 p50 = 12ms**；
 *   失败按小时成簇（08/09/12/13/14/15/16 点）⇒ 上游故障窗口，但窗口内每次都要等满 12s。
 *
 * 根因：`terrariumFailUntil` 只在 `loadTerrariumElevTile` 的「三镜像全败」分支设置；
 * 「整批太慢、预算先到」不设冷却 ⇒ 下一请求又从零开始烧预算。
 *
 * 处置：`budgetHit && 零命中` ⇒ 通道级冷却（默认 60s）；**有命中只算缺片**（B4171 的瓦片级负缓存）。
 * 另：失败原因进环形缓冲（最近 5 条）并透出 `/api/health.elevationSource.recentFailures`
 * —— 上游恢复后 `degraded:false`，仍能回答"刚才为什么全挂"。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import fs from 'node:fs';
import {
  tileProxyRouter,
  setTerrariumLoaderForTest,
  resetElevationFailStateForTest,
  resetTerrariumElevTileCacheForTest,
  resetElevationFailureRingForTest,
  setTileOutboundForTest,
  resetTerrariumFailStateForTest,
  elevationSourceStatus,
  elevationFailStateForTest,
} from '../../server/routes/tile_proxy.ts';

const SRC = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');

let app: express.Express;
let srv: { close: () => Promise<void> } | null = null;
let base = '';

beforeEach(async () => {
  process.env.TILE_PROXY_ENABLED = 'true';
  app = express();
  app.use(express.json());
  app.use(tileProxyRouter);
  // B3706：`listen(0)` 可能分到 fetch 禁区端口 ⇒ 用 startFetchSafe 重试
  const h = await startFetchSafe(() => app.listen(0) as never);
  base = h.base;
  srv = h;
  resetElevationFailStateForTest();
  resetTerrariumElevTileCacheForTest();
  resetElevationFailureRingForTest();
  resetTerrariumFailStateForTest();
  setTileOutboundForTest(null);
});

afterEach(async () => {
  setTerrariumLoaderForTest(null);
  resetElevationFailStateForTest();
  resetTerrariumElevTileCacheForTest();
  resetElevationFailureRingForTest();
  resetTerrariumFailStateForTest();
  delete process.env.TILE_PROXY_ENABLED;
  await srv?.close();
  srv = null;
});

const postElevation = (lats: number[], lngs: number[]) =>
  fetch(`${base}/api/dem/elevation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ latitude: lats, longitude: lngs }),
  });

describe('B4349 高程兜底预算耗尽 → 通道级冷却', () => {
  it('① 行为：预算耗尽且零命中 ⇒ 进冷却，下一次同样请求**毫秒级**返回（不再烧满预算）', async () => {
    setTileOutboundForTest(async () => { throw new Error('fetch failed'); });   // 强制主源失败
    process.env.ELEVATION_FALLBACK_BUDGET_MS = '1200';
    process.env.ELEVATION_PRIMARY_TIMEOUT_MS = '300';
    // terrarium 瓦片「永远不返回」：模拟上游整体挂住（不是某一块缺片）
    setTerrariumLoaderForTest(() => new Promise(() => {}));

    const t0 = Date.now();
    const r1 = await postElevation([34.38], [109.28]);
    const d1 = Date.now() - t0;
    expect(r1.status).toBe(502);
    expect(d1).toBeGreaterThanOrEqual(1000);           // 第一次真的等预算
    // 冷却已登记
    const st = elevationSourceStatus();
    expect(st.fallbackCoolingSec).toBeGreaterThan(0);
    expect(elevationFailStateForTest().fallbackNote).toMatch(/预算耗尽/);

    const t1 = Date.now();
    const r2 = await postElevation([34.38], [109.28]);
    const d2 = Date.now() - t1;
    expect(r2.status).toBe(502);
    // 冷却期内不再重烧预算：**第二次必须远小于第一次**
    expect(d2).toBeLessThan(800);
    expect(d2).toBeLessThan(d1);
  }, 30000);

  it('② 反证：只要有**一块**瓦片拿到，就**不**因"预算耗尽"设通道级冷却（个别缺片不能拖垮整片区域）', async () => {
    setTileOutboundForTest(async () => { throw new Error('fetch failed'); });   // 强制主源失败
    process.env.ELEVATION_FALLBACK_BUDGET_MS = '1500';
    let n = 0;
    // 前 4 次（同一批）立刻返回；之后的批次一律挂住 ⇒ 第二批超预算、但已有命中
    setTerrariumLoaderForTest(async () => {
      n += 1;
      if (n <= 4) return { w: 4, h: 4, data: new Int16Array(16).fill(1200) };
      return new Promise(() => {});
    });
    // 8 个相距很远的不同点 ⇒ 至少两块瓦片、分两批
    const r1 = await postElevation(
      [20.1, 30.2, 40.3, 50.4, 55.5, 60.6, 10.7, 5.8],
      [100.1, 105.2, 110.3, 115.4, 120.5, 125.6, 130.7, 135.8],
    );
    expect([200, 502]).toContain(r1.status);
    // 关键：命中过就不许把**整条通道**判死（否则个别缺片会误伤其它区域）
    expect(elevationSourceStatus().fallbackCoolingSec).toBe(0);
  }, 30000);

  it('③ 失败原因留档：502 之后 `recentFailures` 有记录（上游恢复后仍能回答"刚才为什么挂"）', async () => {
    setTileOutboundForTest(async () => { throw new Error('fetch failed'); });   // 强制主源失败
    process.env.ELEVATION_FALLBACK_BUDGET_MS = '900';
    process.env.ELEVATION_PRIMARY_TIMEOUT_MS = '250';
    setTerrariumLoaderForTest(() => new Promise(() => {}));
    const r = await postElevation([30.1], [120.2]);
    expect(r.status).toBe(502);
    const st = elevationSourceStatus();
    expect(st.recentFailures.length).toBeGreaterThanOrEqual(1);
    const f = st.recentFailures[st.recentFailures.length - 1];
    expect(f.at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(f.primary.length).toBeGreaterThan(0);
  }, 30000);

  it('④ 源码判据：预算耗尽分支必须存在，且与"有命中"分开处理', () => {
    expect(SRC).toContain('const loadedAny = missing < order.length;');
    expect(SRC).toMatch(/if \(budgetHit && !loadedAny\) \{/);
    // 冷却必须在 missing 统计之前/同段内设置（不能只写注释不落地）
    expect(SRC).toMatch(/terrariumFailUntil = Date\.now\(\) \+ cd;/);
  });
});
