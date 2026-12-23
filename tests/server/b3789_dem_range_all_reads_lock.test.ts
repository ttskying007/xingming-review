/**
 * B3789 — range 缓存"加了但没生效"（第二次发生）
 *
 * B3776 加了 range 缓存，只在 `fromUrl()`/`getImage()` 期间临时替换全局 fetch；
 * `readRasters()` 的块读取发生在还原之后 ⇒ 走原始全局 fetch，缓存一次都没被问到。
 * 实测（43.55°N/87.05°E，连续三次）：`lookups` 恒 2、`hits` 恒 0，而每次分析实际有 4–6 次读。
 *
 * 修法：geotiff 的 `FetchClient` 硬编码全局 fetch（无注入点）⇒ 改用 `fromCustomClient`
 * + 自己的 `BaseClient`/`BaseResponse` 子类，**所有**读都经过 `cachingGeoTiffFetch`；
 * 同时去掉全局 fetch 突变（并发下不安全：A 请求还原后，B 请求的读会绕过直连与缓存）。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server/routes/dem_proxy.ts'), 'utf8');
const COG = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N33_00_E110_00_DEM/Copernicus_DSM_COG_10_N33_00_E110_00_DEM.tif';

afterEach(async () => {
  const m = await import('../../server/routes/dem_proxy');
  m.setDirectFetchForTest(null);
  m.clearRangeCacheForTest();
});

describe('B3789 range 缓存覆盖全部读', () => {
  it('锁1：默认 COG 加载器走自定义 Client；不再替换全局 fetch', () => {
    expect(SRC).toContain('class CachingRangeClient extends BaseClient {');
    expect(SRC).toContain('fromCustomClient(new CachingRangeClient(url), { maxRanges: 0 })');
    expect(SRC).toContain('let tiffLoader: typeof fromUrl = defaultTiffLoader;');
    expect(SRC).not.toContain('.fetch = cachingGeoTiffFetch;');
    expect(SRC).not.toContain('originalFetch');
  });

  it('锁2（行为）：同一个 Range 走 Client 两次 → 只出站一次，且第二次数据仍正确', async () => {
    const m = await import('../../server/routes/dem_proxy');
    let calls = 0;
    m.setDirectFetchForTest(async () => {
      calls += 1;
      return new Response(new Uint8Array([7, 8, 9, 10]), {
        status: 206,
        headers: { 'content-range': 'bytes 0-3/1000', 'content-type': 'application/octet-stream' },
      });
    });
    const client = m.cachingRangeClientForTest(COG);
    const r1 = await client.request({ headers: { Range: 'bytes=0-3' } });
    const r2 = await client.request({ headers: { Range: 'bytes=0-3' } });
    expect(calls).toBe(1);                       // ← B3776 时这里是 2（缓存没被问到）
    expect(r1.status).toBe(206);
    expect(r2.status).toBe(206);
    expect(r1.getHeader('content-range')).toContain('bytes 0-3/1000');
    expect(new Uint8Array(await r2.getData())).toEqual(new Uint8Array([7, 8, 9, 10]));
    expect(m.getRangeCacheStats().hits).toBe(1);
    expect(m.getRangeCacheStats().lookups).toBe(2);
  });

  it('锁3（行为）：不同 Range 各自出站；非 COG 不缓存', async () => {
    const m = await import('../../server/routes/dem_proxy');
    let calls = 0;
    m.setDirectFetchForTest(async () => { calls += 1; return new Response(new Uint8Array([1]), { status: 206 }); });
    const client = m.cachingRangeClientForTest(COG);
    await client.request({ headers: { Range: 'bytes=0-1' } });
    await client.request({ headers: { Range: 'bytes=100-101' } });
    expect(calls).toBe(2);
    const other = m.cachingRangeClientForTest('https://example.com/x.tif');
    await other.request({ headers: { Range: 'bytes=0-1' } });
    await other.request({ headers: { Range: 'bytes=0-1' } });
    expect(calls).toBe(4);                        // 非 COG 两次都出站
    expect(m.getRangeCacheStats().entries).toBe(2);
  });
});
