/**
 * B3749 — 客户端一直在调、服务端却没有的两个端点
 *
 * 实机证据：`GET /api/geo/reverse` 恒 **404**（curl 亦然），而
 *   `FengshuiYinPanel` 选点后就调它取地名、`yang_constants` 调 `/api/geo/geocode` 解析地址。
 * ⇒ 地名永远为空、地址永远解析失败 —— 用户看到的"近西安约 34km"其实是兜底文案。
 * 这是**契约断裂**，不是缺 key（缺 key 只会降级/502，不会 404）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { startFetchSafe } from '../fixtures/fetch_safe_server';
import { geoProxyRouter, setOutboundForTest, setAmapKeysReaderForTest, clearGeoProxyCache } from '../../server/routes/geo_proxy';

// B3706 锁：起服务 + fetch 必须用 startFetchSafe（`listen(0)` 可能落在 Fetch 禁用端口 → 假红）
async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const makeApp = () => {
    const app = express();
    app.use(express.json());
    app.use(geoProxyRouter);
    return app;
  };
  const srv = await startFetchSafe(() => makeApp().listen(0));
  try {
    await fn(srv.base);
  } finally {
    await srv.close();
  }
}

const okJson = (json: unknown) => ({ ok: true, status: 200, json: async () => json });

describe('B3749 /api/geo/reverse 与 /api/geo/geocode', () => {
  const outboundMock = vi.fn();
  beforeEach(() => {
    outboundMock.mockReset();
    clearGeoProxyCache();
    setOutboundForTest(outboundMock);
  });
  afterEach(() => vi.restoreAllMocks());

  it('锁1：路由存在（不再 404）——rev 无 key 走 Nominatim', async () => {
    setAmapKeysReaderForTest(async () => []);
    outboundMock.mockResolvedValue(okJson({ display_name: '陕西省西安市临潼区秦始皇陵' }));
    await withServer(async (base) => {
      const r = await fetch(`${base}/api/geo/reverse?lng=109.2785&lat=34.3817`);
      expect(r.status).toBe(200);
      const j = await r.json() as { displayName: string | null; source: string | null; degraded: boolean };
      expect(j.displayName).toContain('秦始皇陵');
      expect(j.source).toBe('nominatim');
      expect(j.degraded).toBe(false);
    });
  });

  it('锁2：有高德 key 时**结果优先高德**（两源并行，不再串行等待）', async () => {
    setAmapKeysReaderForTest(async () => ['k1']);
    // 两源并行：高德回中文地名、Nominatim 回英文；最终必须取高德
    outboundMock.mockImplementation(async (url: string) => {
      if (String(url).includes('restapi.amap.com')) {
        return okJson({ status: '1', regeocode: { formatted_address: '陕西省西安市临潼区' } });
      }
      return okJson({ display_name: "Lintong, Xi'an, Shaanxi" });
    });
    await withServer(async (base) => {
      const j = await (await fetch(`${base}/api/geo/reverse?lng=109.2785&lat=34.3817`)).json() as { source: string; displayName: string };
      expect(j.source).toBe('amap');
      expect(j.displayName).toBe('陕西省西安市临潼区');
      // 并行是**刻意**的：串行实测 3.39s > 客户端 3s abort → 地名永远不显示
      const urls = outboundMock.mock.calls.map((c) => String(c[0]));
      expect(urls.some((u) => u.includes('nominatim'))).toBe(true);
      expect(urls.some((u) => u.includes('restapi.amap.com'))).toBe(true);
    });
  });

  it('锁3：两源都失败 → 200 + displayName:null + degraded（不抛 5xx，选点交互不受影响）', async () => {
    setAmapKeysReaderForTest(async () => ['k1']);
    outboundMock.mockResolvedValue({ ok: false, status: 502, json: async () => ({}) });
    await withServer(async (base) => {
      const r = await fetch(`${base}/api/geo/reverse?lng=109.2785&lat=34.3817`);
      expect(r.status).toBe(200);
      const j = await r.json() as { displayName: null; degraded: boolean; reason: string };
      expect(j.displayName).toBeNull();
      expect(j.degraded).toBe(true);
      expect(typeof j.reason).toBe('string');
    });
  });

  it('锁4：坐标非法 → 400（具体原因）', async () => {
    await withServer(async (base) => {
      const r = await fetch(`${base}/api/geo/reverse?lng=999&lat=34`);
      expect(r.status).toBe(400);
      const j = await r.json() as { error: string };
      expect(j.error).toContain('lng/lat');
    });
  });

  it('锁5：geocode 返回的 lat/lng 必须是 **number**（客户端按 typeof 判）', async () => {
    setAmapKeysReaderForTest(async () => []);
    outboundMock.mockResolvedValue(okJson([{ lat: '34.3817', lon: '109.2785', display_name: '临潼区' }]));
    await withServer(async (base) => {
      const j = await (await fetch(`${base}/api/geo/geocode?q=${encodeURIComponent('秦始皇陵')}`)).json() as { lat: unknown; lng: unknown; displayName: string };
      expect(typeof j.lat).toBe('number');
      expect(typeof j.lng).toBe('number');
      expect(j.displayName).toBe('临潼区');
    });
  });

  it('锁6：geocode 查不到 → 200 + null（客户端会回落直连/提示，不该 5xx）', async () => {
    setAmapKeysReaderForTest(async () => []);
    outboundMock.mockResolvedValue(okJson([]));
    await withServer(async (base) => {
      const r = await fetch(`${base}/api/geo/geocode?q=${encodeURIComponent('不存在的地方xyz')}`);
      expect(r.status).toBe(200);
      const j = await r.json() as { lat: null; degraded: boolean };
      expect(j.lat).toBeNull();
      expect(j.degraded).toBe(true);
    });
  });
});
