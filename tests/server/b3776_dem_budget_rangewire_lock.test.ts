/**
 * B3776 — 缓存键读不到 geotiff 的 Range 头 = 缓存从来没生效；总预算 90s 让用户干等 43 秒
 *
 * 实测（2026-10-27，本机到 S3 约 100–190 KB/s）：
 * `/api/dem/copernicus` 冷启动 43.6s → 502（readRasters 20s + overview 20s），
 * B3775 部署后**仍是冷 43.9s / 暖 17.9s** —— 因为 geotiff 发的是 `Headers` 实例/小写键，键恒为 null。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'server/routes/dem_proxy.ts'), 'utf8');
const URL_COG = 'https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N32_00_E111_00_DEM/Copernicus_DSM_COG_10_N32_00_E111_00_DEM.tif';

describe('B3776 range 缓存真的生效 + 总预算可配', () => {
  afterEach(async () => {
    const m = await import('../../server/routes/dem_proxy');
    m.clearRangeCacheForTest();
    m.setDirectFetchForTest(null);
  });

  it('锁1（源码）：头部取值大小写无关且支持 Headers 实例', () => {
    expect(SRC).toContain('function headerValue(');
    expect(SRC).toContain("const v = h.get(name);");
    expect(SRC).toContain('const lower = name.toLowerCase();');
    expect(SRC).toContain("const range = headerValue(init?.headers, 'Range');");
  });

  it('锁2（行为）：Headers 实例（小写 range）也能命中缓存', async () => {
    const m = await import('../../server/routes/dem_proxy');
    m.clearRangeCacheForTest();
    let calls = 0;
    m.setDirectFetchForTest(async () => { calls += 1; return new Response(new Uint8Array([9, 9, 9]).buffer, { status: 206 }); });
    const f = m.cachingGeoTiffFetchForTest() as unknown as (u: string, i: { headers: Headers }) => Promise<Response>;
    await f(URL_COG, { headers: new Headers({ range: 'bytes=0-99' }) });
    await f(URL_COG, { headers: new Headers({ Range: 'bytes=0-99' }) });
    expect(calls).toBe(1);
    const st = m.getRangeCacheStats();
    expect(st.entries).toBe(1);
    expect(st.lookups).toBe(2);
    expect(st.hits).toBe(1);
  }, 30000);

  it('锁3（行为）：普通小写对象键同样命中（{range: …}）', async () => {
    const m = await import('../../server/routes/dem_proxy');
    m.clearRangeCacheForTest();
    let calls = 0;
    m.setDirectFetchForTest(async () => { calls += 1; return new Response(new Uint8Array([1]).buffer, { status: 206 }); });
    const f = m.cachingGeoTiffFetchForTest() as unknown as (u: string, i: { headers: Record<string, string> }) => Promise<Response>;
    await f(URL_COG, { headers: { range: 'bytes=0-9' } });
    await f(URL_COG, { headers: { range: 'bytes=0-9' } });
    expect(calls).toBe(1);
  }, 30000);

  it('锁4（源码）：请求总预算默认 25s 且可 env 调整（0 = 旧 90s）', () => {
    expect(SRC).toContain('const REQUEST_TOTAL_BUDGET_MS = (() => {');
    expect(SRC).toContain("process.env.DEM_REQUEST_BUDGET_MS ?? 25_000");
    expect(SRC).toContain('if (n === 0) return 90_000;');
    expect(SRC).toContain('Math.max(3_000, Math.min(120_000, n))');
  });

  it('锁5：/api/health.demProxy 透出缓存命中与预算（只读、不判失败）', async () => {
    const { demProxyHealth } = await import('../../server/health_extra');
    const h = demProxyHealth();
    if (h) {
      expect(typeof h.rangeCacheHits).toBe('number');
      expect(typeof h.rangeCacheLookups).toBe('number');
      expect(typeof h.requestBudgetMs).toBe('number');
    }
    const srv = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(srv).toContain('demProxy: demProxyHealth()');
  });
});
