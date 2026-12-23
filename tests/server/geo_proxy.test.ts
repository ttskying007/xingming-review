/**
 * geo_proxy 服务端代理路由测试（离线：注入 outbound/amapKeysReader，不起真实出站请求）
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'net';
import {
  geoProxyRouter,
  setOutboundForTest,
  setAmapKeysReaderForTest,
  clearGeoProxyCache,   
  resetOverpassFailCacheForTest,   // B4350：失败负缓存（用例间必须清）
  resetOverpassChannelForTest,   // B4359：通道级冷却（用例间必须清）
} from '../../server/routes/geo_proxy';

/** 起临时 server 并返回 base URL；调用完自动关闭 */
async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(geoProxyRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

const okJson = (json: unknown) => ({ ok: true, status: 200, json: async () => json });
const errJson = (status: number, error: string) => ({ ok: false, status, json: async () => ({ error }) });

describe('POST /api/geo/overpass-proxy', () => {
  const outboundMock = vi.fn();
  beforeEach(() => {
    outboundMock.mockReset();
    clearGeoProxyCache(); // 防缓存跨用例泄漏
    resetOverpassFailCacheForTest(); // B4350：失败负缓存也要清（否则 502 用例污染下一条）
    resetOverpassChannelForTest();   // B4359：**通道级冷却**同理（否则下一条用例直接 502）
    setOutboundForTest(outboundMock);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('任一镜像完整成功 → 200 + Overpass 原始 JSON 透传', async () => {
    const overpassJson = { elements: [{ type: 'node', id: 1, lat: 31, lon: 121 }] };
    outboundMock.mockResolvedValue(okJson(overpassJson));
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ql: '[out:json][timeout:20];(node["place"]);out;' }),
      });
      expect(resp.status).toBe(200);
      expect(await resp.json()).toEqual(overpassJson);
    });
    // 并发轮询全部镜像
    expect(outboundMock).toHaveBeenCalledTimes(8);
  });

  it('全部镜像失败（HTTP 错误）→ 502 + 聚合诊断', async () => {
    outboundMock.mockResolvedValue(errJson(504, 'Gateway Timeout'));
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ql: '[out:json];(node);out;' }),
      });
      expect(resp.status).toBe(502);
      const body = await resp.json();
      expect(body.error).toContain('HTTP 504');
      expect(body.error).toContain('8 镜像');
    });
  });

  it('响应缓存：同 ql 复查命中缓存，不再出站请求', async () => {
    outboundMock.mockResolvedValue(okJson({ elements: [] }));
    await withServer(async base => {
      const opts = {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ql: '[out:json];(node);out;' }),
      };
      const r1 = await fetch(`${base}/api/geo/overpass-proxy`, opts);
      const r2 = await fetch(`${base}/api/geo/overpass-proxy`, opts);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(outboundMock).toHaveBeenCalledTimes(8); // 仅首查轮询
    });
  });

  it('非法参数（缺 ql / 超长）→ 400', async () => {
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      expect(resp.status).toBe(400);
      expect(outboundMock).not.toHaveBeenCalled();
    });
  });
});

describe('POST /api/geo/amap-proxy', () => {
  const outboundMock = vi.fn();
  beforeEach(() => {
    outboundMock.mockReset();
    clearGeoProxyCache(); // 防缓存跨用例泄漏
    resetOverpassFailCacheForTest(); // B4350：失败负缓存也要清（否则 502 用例污染下一条）
    resetOverpassChannelForTest();   // B4359：**通道级冷却**同理（否则下一条用例直接 502）
    setOutboundForTest(outboundMock);
    setAmapKeysReaderForTest(async () => ['test-key']);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('key 未配置 → 400', async () => {
    setAmapKeysReaderForTest(async () => []);
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/amap-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 31.23, lng: 121.47, radius: 500 }),
      });
      expect(resp.status).toBe(400);
      expect(outboundMock).not.toHaveBeenCalled();
    });
  });

  it('成功 → 200 + 高德 JSON 透传（key 服务端拼接，不出现在请求体）', async () => {
    const amapJson = { status: '1', count: '1', pois: [{ id: 'B1', name: '测试POI' }] };
    outboundMock.mockResolvedValue(okJson(amapJson));
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/amap-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 31.23, lng: 121.47, radius: 500 }),
      });
      expect(resp.status).toBe(200);
      expect(await resp.json()).toEqual(amapJson);
    });
    const calledUrl = outboundMock.mock.calls[0][0] as string;
    expect(calledUrl).toContain('restapi.amap.com');
    expect(calledUrl).toContain('key=test-key');
    expect(calledUrl).toContain('location=121.470000,31.230000');
  });

  it('业务失败（status=0）→ 502 + infocode 诊断', async () => {
    outboundMock.mockResolvedValue(okJson({ status: '0', infocode: '10003', info: 'INVALID_USER_DOMAIN' }));
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/amap-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat: 31.23, lng: 121.47, radius: 500 }),
      });
      expect(resp.status).toBe(502);
      const body = await resp.json();
      expect(body.error).toContain('10003');
    });
  });
});

/**
 * B3763 — 等所有镜像返回 = 被最慢的那个拖住
 *
 * 实测：同一 ql 走代理稳定 10.2s（`OVERPASS_PROXY_TIMEOUT` 满值），而单打某个镜像常 1–3s 就返回。
 * 修复前 `await Promise.all(8 镜像)`：1 个超时就把整条链路拖到上限（阴宅 `earlyWaterMs≈10.0s` 即此）。
 */
describe('B3763 Overpass 先到先用（慢镜像不许拖住整体）', () => {
  const outboundMock = vi.fn();
  beforeEach(() => {
    outboundMock.mockReset();
    clearGeoProxyCache();
    resetOverpassFailCacheForTest(); // B4350：失败负缓存也要清（否则 502 用例污染下一条）
    resetOverpassChannelForTest();   // B4359：**通道级冷却**同理（否则下一条用例直接 502）
    setOutboundForTest(outboundMock);
  });

  it('一个快镜像（有要素）+ 一个 5s 慢镜像 → 响应应远早于 5s（≤2s）', async () => {
    let call = 0;
    outboundMock.mockImplementation(async () => {
      const idx = call++;
      if (idx === 0) return okJson({ elements: [{ type: 'node', id: 1, lat: 34, lon: 109 }] });
      // 其余镜像都慢（模拟超时/拥塞）
      await new Promise((r) => setTimeout(r, 5000));
      return errJson(504, 'Gateway Timeout');
    });
    await withServer(async (base) => {
      const t0 = Date.now();
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ql: '[out:json][timeout:20];(node["place"]);out;' }),
      });
      const elapsed = Date.now() - t0;
      expect(resp.status).toBe(200);
      const body = await resp.json() as { elements: unknown[] };
      expect(body.elements.length).toBe(1);
      expect(elapsed).toBeLessThan(2000); // 修复前会 ≈5000ms
    });
  }, 30000);

  it('快镜像返回空结果时不提前裁决（空响应不能抢走真实数据）', async () => {
    let call = 0;
    outboundMock.mockImplementation(async () => {
      const idx = call++;
      if (idx === 0) return okJson({ elements: [] });          // 空（区域覆盖差异导致）
      if (idx === 1) { await new Promise((r) => setTimeout(r, 300)); return okJson({ elements: [{ type: 'node', id: 2 }] }); }
      await new Promise((r) => setTimeout(r, 1200));
      return errJson(504, 'Gateway Timeout');
    });
    await withServer(async (base) => {
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ql: '[out:json];(node["natural"="water"]);out;' }),
      });
      const body = await resp.json() as { elements: Array<{ id: number }> };
      expect(body.elements.map(e => e.id)).toEqual([2]); // 拿到真实数据，不是空
    });
  }, 30000);
});

describe('B3763b 空结果也要有上限地等', () => {
  const outboundMock = vi.fn();
  beforeEach(() => { outboundMock.mockReset(); clearGeoProxyCache(); resetOverpassFailCacheForTest(); resetOverpassChannelForTest(); setOutboundForTest(outboundMock); });

  it('所有镜像都只回空 + 有慢镜像 → 仍在 ~3s 内返回空结果（不是 10s）', async () => {
    let call = 0;
    outboundMock.mockImplementation(async () => {
      const idx = call++;
      if (idx === 0) return okJson({ elements: [] });      // 快速空结果
      await new Promise((r) => setTimeout(r, 9000));
      return errJson(504, 'Gateway Timeout');
    });
    await withServer(async (base) => {
      const t0 = Date.now();
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ql: '[out:json];(node["natural"="water"]);out;' }),
      });
      const elapsed = Date.now() - t0;
      expect(resp.status).toBe(200);
      expect((await resp.json() as { elements: unknown[] }).elements).toEqual([]);
      expect(elapsed).toBeLessThan(4500);   // 修复前 ≈9000ms（等最慢镜像）
      expect(elapsed).toBeGreaterThanOrEqual(2500); // 但要"等一会儿"（不能 0ms 就判空）
    });
  }, 30000);
});

/**
 * B4024d — `/api/geo/geocode` 的行为锁（**迁自 `tests/server/tile_proxy.test.ts`**）
 *
 * 原 4 个用例测的是 `tileProxyRouter` 里的同名路由 —— 那个**永不命中**（`geoProxyRouter` 先注册），
 * 所以它们保护的是一条从未在生产执行的实现。B4024 删除死代码后，把它迁到真 router 上。
 */
describe('B4024d GET /api/geo/geocode（真 router）', () => {
  let srv: http.Server | null = null;
  let gbase = '';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b4024d-'));

  beforeEach(async () => {
    process.env.CONFIG_FILE = path.join(tmp, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
    const cfg = await import('../../server/config_store');
    cfg.loadConfig();
    const app = express();
    app.use(geoProxyRouter);
    srv = http.createServer(app);
    await new Promise<void>((r) => srv!.listen(0, '127.0.0.1', () => r()));
    gbase = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    if (srv) await new Promise<void>((r) => srv!.close(() => r()));
    srv = null;
    setAmapKeysReaderForTest(async () => [] as string[]);
    setOutboundForTest((() => Promise.resolve(new Response('{}'))) as never);
  });

  const okResp = (obj: unknown) =>
    new Response(JSON.stringify(obj), { status: 200, headers: { 'content-type': 'application/json' } });

  it('高德成功 → 200 + { lat, lng, displayName, source:"amap" }（key 服务端拼接）', async () => {
    setAmapKeysReaderForTest(async () => ['test-key']);
    const calls: string[] = [];
    setOutboundForTest((async (url: string) => {
      calls.push(String(url));
      return okResp({ status: '1', geocodes: [{ location: '121.4737,31.2304', formatted_address: '上海市' }] });
    }) as never);
    const r = await fetch(`${gbase}/api/geo/geocode?q=${encodeURIComponent('上海市')}`);
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ lat: 31.2304, lng: 121.4737, displayName: '上海市', source: 'amap' });
    expect(calls.some((u) => u.includes('restapi.amap.com'))).toBe(true);
    expect(calls.some((u) => u.includes('key=test-key'))).toBe(true);
  });

  it('高德业务失败 → nominatim 服务端 fallback → source:"nominatim"', async () => {
    setAmapKeysReaderForTest(async () => ['test-key']);
    setOutboundForTest((async (url: string) => {
      if (String(url).includes('restapi.amap.com')) return okResp({ status: '0', info: 'INVALID_USER_KEY' });
      return okResp([{ lat: '31.23', lon: '121.47', display_name: 'Shanghai' }]);
    }) as never);
    const r = await fetch(`${gbase}/api/geo/geocode?q=${encodeURIComponent('上海')}`);
    expect(r.status).toBe(200);
    expect((await r.json() as { source: string }).source).toBe('nominatim');
  });

  it('非法参数（缺 q）→ 400 且不出站', async () => {
    let hits = 0;
    setOutboundForTest((async () => { hits += 1; return okResp({}); }) as never);
    const r = await fetch(`${gbase}/api/geo/geocode`);
    expect(r.status).toBe(400);
    expect(hits).toBe(0);
  });
});
