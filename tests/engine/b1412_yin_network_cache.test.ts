/**
 * B1412 — 阴宅分析网络快照缓存锁（/api/fengshui/yin 性能，B1409 P2 登记：avg 14.1s / max 154.7s）
 *
 * 背景：user_activity 实录（20260919-22）显示 /api/fengshui/yin avg 14.1s / max 154.7s。
 * 合成 DEM 全程仅 4.4s（探针），主要服务端可优化项在网络快照重复获取：
 * ① OSM 水体/道路/桥塔缓存 TTL 仅 5min（Overpass 单查询 timeout:15s，两段最多 2 次串行），
 *    uncached 报告变体（条文指纹/补丁变化）在 10min 报告缓存失效后重复打网络；
 * ② 卫星指数（NDWI/NDVI）完全没有缓存，每次 uncached 请求重拉 3 波段 GeoTIFF。
 *
 * 修复（本轮）：
 * - dem_client.ts：OSM 成功结果 TTL 5min→24h、容量 50→200（低频变化地物；
 *   24h 与 dem_cache 口径一致，B1407 serve-stale 先例；null 失败不缓存，重试窗口不变）
 * - satellite_index.ts：成功结果新增进程内 TTL 缓存（24h，Sentinel-2 5 天重访）；
 *   null 失败不缓存（「不重试」口径不变，下次请求仍可重试）
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { fetchOSMWaterBodies } from '../../src/engine/fengshui/dem_client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** **B5195** —— 取"真 fetch"之前必须先 `vi.unstubAllGlobals()`。
 *  全仓 39 个文件会 `vi.stubGlobal('fetch', …)`；同一 worker 里先跑的文件若没恢复全局，
 *  这里抓到的就是**别人的 stub**（B5193 在 `b4359` 定位到的根因）。
 *  注意：原先只有 `afterEach` 里的 `vi.unstubAllGlobals()` —— 那对"加载时取全局"**无效**。 */
vi.unstubAllGlobals();
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
  vi.unstubAllGlobals();
});

describe('B1412 阴宅网络快照缓存', () => {
  it('锁1：fetchOSMWaterBodies 成功结果 24h 内二次调用命中缓存（网络仅发一次）', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls++;
      return {
        ok: true,
        json: async () => ({ elements: [] }), // 合法空结果（W15 口径：[]=非失败）
      } as unknown as Response;
    }));
    const first = await fetchOSMWaterBodies(30.131, 120.082, 2000);
    const second = await fetchOSMWaterBodies(30.131, 120.082, 2000);
    expect(first).toEqual([]);
    expect(second).toEqual([]);
    expect(calls).toBe(1); // 二次调用走缓存，不再打 Overpass
  });

  it('锁2：失败结果（null）不入缓存——两次调用均重试网络（重试窗口不变）', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls++;
      return { ok: false, status: 502, json: async () => ({ error: 'mirror down' }) } as unknown as Response;
    }));
    const a = await fetchOSMWaterBodies(30.141, 120.092, 2000);
    const b = await fetchOSMWaterBodies(30.141, 120.092, 2000);
    expect(a).toBeNull();
    expect(b).toBeNull();
    // 失败不入缓存：第二次调用必须重新触达网络（attemptRadii 扩半径重试，
    // 单次调用可能多次 fetch，但至少 >1 且两次调用均重新发起，非缓存命中）
    expect(calls).toBeGreaterThanOrEqual(2);
  });

  it('锁3：源码锁——OSM TTL=24h/容量200 与卫星指数 24h 缓存常量在位', () => {
    const demSrc = readFileSync(join(__dirname, '../../src/engine/fengshui/dem_client.ts'), 'utf-8');
    expect(demSrc).toContain('const OSM_CACHE_TTL = 24 * 60 * 60 * 1000');
    expect(demSrc).toContain('const OSM_CACHE_MAX = 200');
    const satSrc = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/satellite_index.ts'), 'utf-8');
    expect(satSrc).toContain('const SAT_INDEX_CACHE_TTL = 24 * 60 * 60 * 1000');
    expect(satSrc).toContain('SAT_INDEX_CACHE.set(cacheKey');
    // 失败路径不写缓存：null 早退发生在 set 之前
    expect(satSrc.indexOf('if (bands.some((b) => b === null)) return null;'))
      .toBeLessThan(satSrc.indexOf('SAT_INDEX_CACHE.set(cacheKey'));
  });
});
