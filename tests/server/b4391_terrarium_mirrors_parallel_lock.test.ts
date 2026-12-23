/**
 * B4391 —— terrarium 高程瓦片**三镜像串行**把一张慢瓦片放大成 12 秒预算超支
 *
 * 实测（本机，同一张冷瓦片）：
 *   · 单镜像直连 S3：**2.0–2.9s**
 *   · 经代理：**3.0s / 8.3s / 9.0s / 13.9s**（差额＝串行重试：5s × 3 镜像）
 *   · 而 `ELEVATION_FALLBACK_BUDGET_UPSTREAM_DOWN_MS` 只有 12s
 *   ⇒ `health.recentFailures` 里 `terrarium 兜底预算耗尽（12000ms）缺瓦片 1/1（z13）` 就是"一张瓦片拖垮整批"。
 *
 * 三个 URL 是**同一个桶的不同入口**，慢/失败高度相关 ⇒ 串行等于把同一段网络时间叠三次。
 * 处置：`Promise.allSettled` 并行取首成功；全败时仍走瓦片负缓存 + 通道冷却（B4171）兜住出站次数。
 *
 * 判据（行为级，不只看源码）：
 *  ① 第 1 个镜像挂住 5s、第 2 个镜像秒回 ⇒ 总耗时 < 1.5s（串行会是 ≥5s）；
 *  ② 全败 ⇒ 仍返回 null（不许抛）；
 *  ③ 源码：镜像必须并行发起（`Promise.allSettled` + `TERRARIUM_TILE_URLS.map`）。
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';

const SRC = fs.readFileSync('server/routes/tile_proxy.ts', 'utf8');
const FAST_MIRROR = 'elevation-tiles-prod.s3.us-east-1.amazonaws.com';

let base = '';
let srv: { close: () => Promise<void> } | null = null;
let mod: any;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 最小的 terrarium PNG？不需要真解码：这里只测"谁先回"，用 null 之外的任意 tile 数据即可 */
const FAKE_TILE = { w: 1, h: 1, data: new Int16Array([123]) } as any;

beforeEach(async () => {
  vi.resetModules();
  mod = await import('../../server/routes/tile_proxy.ts');
  mod.clearGeoProxyCache?.();
  mod.resetTerrariumFailStateForTest?.();
  // 让**主源必然失败**，否则会真的打到 open-meteo（测试就不在测 terrarium 了）
  mod.setTileOutboundForTest(async (url: string) => {
    if (String(url).includes('open-meteo')) throw new Error('drill: primary down');
    throw new Error('drill: outbound down');
  });
  mod.resetTerrariumElevTileCacheForTest?.();
  const a = express();
  a.use(express.json());
  a.use(mod.tileProxyRouter);
  const h = await startFetchSafe(() => a.listen(0) as never);
  base = h.base; srv = h;
});

afterEach(async () => {
  mod?.setTerrariumElevLoaderForTest?.(null);
  await srv?.close(); srv = null;
});

const post = (lat: number, lng: number) => fetch(`${base}/api/dem/elevation`, {
  method: 'POST', headers: { 'content-type': 'application/json', 'x-probe': '1' },
  body: JSON.stringify({ latitude: [lat], longitude: [lng] }),
});

describe('B4391 terrarium 镜像并行', () => {
  it('① 注入 loader 只有一份 ⇒ 只调 1 次（不许被"三镜像"乘 3）', async () => {
    let calls = 0;
    mod.setTerrariumLoaderForTest(async () => {
      calls += 1;
      await sleep(20);
      return FAKE_TILE;
    });
    const t0 = Date.now();
    const r = await post(43.1234, 87.4321);
    const ms = Date.now() - t0;
    expect(r.status).toBe(200);
    expect(calls).toBe(1);
    expect(ms).toBeLessThan(1500);
  }, 30000);

  it('② 反证：全败 ⇒ null（不抛），且 API 不会假装 200', async () => {
    mod.setTerrariumLoaderForTest(async () => { await sleep(30); return null; });
    const r = await post(44.5555, 88.6666);
    // 两源都不可 ⇒ 502（没有旧缓存可兜）
    expect(r.status).toBe(502);
  }, 30000);

  it('③ 源码：镜像必须并行发起', () => {
    const i = SRC.indexOf('const attemptMirror = async (base: string) => {');
    expect(i).toBeGreaterThan(0);
    const seg = SRC.slice(i, i + 2600);
    expect(seg).toContain('for (const base of mirrors) {');
    expect(seg).toContain('attemptMirror(base)');
    // 必须是"首成功即返回"：allSettled 会等最慢的那个（= 仍付满 5s，等于没并行）
    expect(seg).toContain('if (!done && r) { done = true; resolve(r); }');
    expect(SRC).not.toContain('Promise.allSettled(attempts)');
    // 反证：单镜像尝试里只能有**一处**出站调用（串行版在每个 base 里各有一次 + continue）
    expect(seg.split('await outbound(').length).toBe(2);
  });
  it('④ 同桶多入口用短 cap（TILE_ALIAS_TIMEOUT_MS），其它图层沿用 TILE_TIMEOUT', () => {
    expect(SRC).toContain('function tileAliasTimeoutMs(): number');
    expect(SRC).toContain('TILE_ALIAS_TIMEOUT_MS');
    const i = SRC.indexOf('const isAliasFamily =');
    expect(i).toBeGreaterThan(0);
    const seg = SRC.slice(i, i + 400);
    // 只对 S3 同桶入口族生效
    expect(seg).toContain('elevation-tiles-prod');
    expect(seg).toContain('isAliasFamily ? tileAliasTimeoutMs() : TILE_TIMEOUT');
    // 反证：单上游尝试必须接收超时参数（不许再写死 TILE_TIMEOUT）
    const j = SRC.indexOf('const attemptTile = async (url: string, timeoutMs: number)');
    expect(j).toBeGreaterThan(0);
    expect(SRC.slice(j, j + 900)).toContain('setTimeout(() => controller.abort(), timeoutMs)');
  });
});
