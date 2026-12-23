/**
 * B3775 — COG 冷开是「多次串行 range 请求」，每次 2–4 秒
 *
 * 实测（2026-10-27）：`/api/dem/copernicus` 冷启动 **43.6s → 502**
 * （`overview 读取超时` + `readRasters 超时`），同一 bbox 第二次 7.9s → 200；
 * 单个 256KB range 直连 3.8s / 走代理 2.2s ⇒ 一次冷开要叠 5–10 次 range 往返。
 *
 * 处置：①同一 URL+Range 的结果缓存（≤2MB/条，10 分钟，总上限 96MB）；
 * ②同一瓦片的 GeoTIFF 对象复用（原来 readOverview 里又开一次）。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server/routes/dem_proxy.ts'), 'utf8');

describe('B3775 DEM range 缓存', () => {
  afterEach(async () => {
    const m = await import('../../server/routes/dem_proxy');
    m.clearRangeCacheForTest();
    m.clearTiffObjCacheForTest();
    vi.unstubAllGlobals();
  });

  it('锁1（源码）：缓存常量有界 + 只缓存 Copernicus COG 的 range 响应', () => {
    expect(SRC).toContain('const RANGE_CACHE_MAX_BYTES = 96 * 1024 * 1024;');
    // B3790：单条上限 2MB→4MB（实测最常见的是 2.2–2.4MB 的 COG 块读，旧上限把它们全排除了）
    expect(SRC).toContain('const RANGE_ENTRY_MAX_BYTES = (() => {');
    expect(SRC).toContain("process.env.DEM_RANGE_ENTRY_MAX_MB ?? 4");
    expect(SRC).toContain('const RANGE_CACHE_TTL_MS = 10 * 60 * 1000;');
    expect(SRC).toContain("const isCog = url.includes('copernicus-dem-30m') && url.endsWith('.tif');");
    // 单条超限不入缓存（防把整块瓦片塞进内存）
    expect(SRC).toContain('if (buf.byteLength > RANGE_ENTRY_MAX_BYTES) return;');
  });

  it('锁2（源码）：不再二次开 COG —— readOverview 复用 GeoTIFF 对象', () => {
    const i = SRC.indexOf('const readOverview = async');
    const j = SRC.indexOf('// 预判路径', i);
    const body = SRC.slice(i, j);
    // B4499：取数已包进 `bounded(...)`（带预算），锁**能力**而非字面量位置（B3630/B3933 同族）
    expect(body).toContain('getTiffObjectCached(');
    expect(body).not.toContain('tiffLoader(');
  });

  it('锁3（源码）：geotiff 期间替换的是带缓存的 fetch（不是裸 directFetch）', () => {
    // B3789：不再临时替换全局 fetch —— COG 改由 `fromCustomClient(CachingRangeClient)` 打开，
    // **所有**读（header/IFD/块）都经过 cachingGeoTiffFetch（原来只有开文件那两次，readRasters 绕过去了）
    expect(SRC).toContain('class CachingRangeClient extends BaseClient {');
    expect(SRC).toContain('fromCustomClient(new CachingRangeClient(url), { maxRanges: 0 })');
    expect(SRC).not.toContain('.fetch = cachingGeoTiffFetch;');
    expect(SRC).toContain('const cachingGeoTiffFetch = (async (');
  });

  it('锁4（行为）：同一 URL+Range 第二次命中缓存，不再出站；不同 Range 各走一次', async () => {
    const m = await import('../../server/routes/dem_proxy');
    m.clearRangeCacheForTest();
    let calls = 0;
    m.setDirectFetchForTest(async () => {
      calls += 1;
      const body = new Uint8Array([1, 2, 3, 4, 5]).buffer;
      return new Response(body, { status: 206 });
    });
    const f = m.cachingGeoTiffFetchForTest() as unknown as (u: string, i: { headers: Record<string, string> }) => Promise<Response>;
    const url = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N33_00_E110_00_DEM/Copernicus_DSM_COG_10_N33_00_E110_00_DEM.tif';
    const r1 = await f(url, { headers: { Range: 'bytes=0-1023' } });
    const r2 = await f(url, { headers: { Range: 'bytes=0-1023' } });
    expect(calls).toBe(1);                         // 第二次命中缓存，零出站
    expect(r1.status).toBe(206);
    expect(r2.status).toBe(206);
    expect(new Uint8Array(await r2.arrayBuffer()).length).toBe(5);
    expect(m.getRangeCacheStats().entries).toBe(1);
    await f(url, { headers: { Range: 'bytes=2048-4095' } });
    expect(calls).toBe(2);                         // 不同 range 各自出站
    // 非 COG URL 不缓存（避免把无关请求塞进内存）
    const other = 'https://example.com/other.tif';
    await f(other, { headers: { Range: 'bytes=0-1023' } });
    await f(other, { headers: { Range: 'bytes=0-1023' } });
    expect(calls).toBe(4);
    m.setDirectFetchForTest(null);
  }, 30000);
});

