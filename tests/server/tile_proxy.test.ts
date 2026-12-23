/**
 * tile_proxy 服务端瓦片代理路由测试（离线：注入 outbound/amapKeysReader，不起真实出站请求）
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import {
  tileProxyRouter,
  setTileOutboundForTest,
  setTileAmapKeysReaderForTest,
  setTerrariumLoaderForTest,
  clearTileProxyCache,
  resetElevationFailStateForTest,
  resetTileHostHealthForTest,
  elevationFailStateForTest,
} from '../../server/routes/tile_proxy';
import { createRateLimiter } from '../../server/middleware/rateLimit';
// B3626：高程点缓存是**进程级单例**，跨用例会互相串味 → 每个用例前清空（只改隔离，不改被测语义）
import { elevationCache } from '../../server/elevation_cache.ts';

/**
 * 起临时 server 并返回 base URL；调用完自动关闭。
 *
 * B3510：改用**显式直连 dispatcher** 请求本地服务。原因（全仓分片实测）：
 * shard2 里本文件偶发 `TypeError: fetch failed / Caused by: Error: bad port`，单独跑 32/32 全绿——
 * 典型同进程测试污染：其它用例临时替换过 `globalThis.fetch`（dem_proxy 为 geotiff 替换）或装了全局
 * undici dispatcher（server.ts 的 ProxyAgent），把「访问 127.0.0.1:<临时端口>」也劫持走代理。
 * 本用例要验证的只是「本地路由返回什么」，因此显式用自带 Agent 直连，杜绝跨文件污染。
 */
async function withServer(fn: (base: string, fetcher: typeof fetch) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(tileProxyRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  const undici = await import('undici');
  const agent = new undici.Agent();
  const fetcher = ((u: string, i?: RequestInit) =>
    (undici.fetch as unknown as (a: string, b?: RequestInit & { dispatcher?: unknown }) => Promise<Response>)(
      u, { ...i, dispatcher: agent },
    )) as unknown as typeof fetch;
  try {
    await fn(`http://127.0.0.1:${addr.port}`, fetcher);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
    await agent.close().catch(() => {});
  }
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
/** 合法 IHDR chunk：长度 13 + 'IHDR' + 13 字节数据 + CRC（服务端 isValidPng 校验 8-15 字节） */
const PNG_IHDR_CHUNK = Buffer.concat([
  Buffer.from([0, 0, 0, 13]),
  Buffer.from('IHDR', 'latin1'),
  Buffer.alloc(13),
  Buffer.from([0, 0, 0, 0]),
]);

/** 合法 PNG 瓦片响应（魔数 + IHDR + payload ≥45 字节，通过服务端 isValidPng 加强校验；payload 从偏移 33 起，尾部 padding 仅补足长度） */
const okPng = (payload?: Buffer) => {
  const body = Buffer.concat([
    PNG_MAGIC,
    PNG_IHDR_CHUNK,
    payload ?? Buffer.from([1, 2, 3]),
    Buffer.alloc(32), // 补足到 ≥45 字节（服务端 PNG_MIN_BYTES 校验最小长度）
  ]);
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength),
  };
};
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
/** 合法 JPEG 瓦片响应（SOI 魔数 + EOI + payload + padding ≥8 字节，通过服务端 isValidJpeg） */
const okJpeg = (payload?: Buffer) => {
  const body = Buffer.concat([
    JPEG_MAGIC,
    Buffer.from([0xff, 0xd9]), // EOI
    payload ?? Buffer.from([1, 2, 3]),
    Buffer.alloc(8), // 补足到 ≥8 字节（服务端 JPEG_MIN_BYTES 校验最小长度）
  ]);
  return {
    ok: true,
    status: 200,
    arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength),
  };
};
const okJson = (json: unknown) => ({ ok: true, status: 200, json: async () => json });
const errResp = (status: number) => ({ ok: false, status, json: async () => ({ error: 'upstream' }) });

describe('GET /api/tiles/osm/:z/:x/:y.png', () => {
  const outboundMock = vi.fn();
  let tmpDir = '';

  beforeEach(() => {
  elevationCache.clear();
    outboundMock.mockReset();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tile-cache-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    // CONFIG_FILE 隔离：防读机器本地 config.json（含 tiandituKey 等影响上游链断言）
    process.env.CONFIG_FILE = path.join(tmpDir, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
    clearTileProxyCache(); // 防缓存跨用例泄漏
    resetTileHostHealthForTest(); // B3631: 上游源健康冷却必须跨用例清零
    setTileOutboundForTest(outboundMock);
    // B1190：elevation 兑底链路全局注入失败 loader——本文件用例零真实 AWS 出站（hermetic）；
    // 兑底语义由 b1190_dem_terrarium_fallback.test.ts 专项锁定
    setTerrariumLoaderForTest(async () => null);
  });
  afterEach(() => {
    setTerrariumLoaderForTest(null);
    delete process.env.TILE_PROXY_ENABLED;
    delete process.env.CONFIG_FILE;
    delete process.env.TILE_PROXY_CACHE_DIR;
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('成功 → 200 + image/png + Cache-Control + 原始 PNG 字节透传 + 磁盘缓存写入', async () => {
    const png = Buffer.from([1, 2, 3, 4, 5]);
    outboundMock.mockResolvedValue(okPng(png));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      expect(resp.status).toBe(200);
      expect(resp.headers.get('content-type')).toBe('image/png');
      expect(resp.headers.get('cache-control')).toBe('public, max-age=86400');
      const buf = Buffer.from(await resp.arrayBuffer());
      expect(buf.subarray(0, 8).equals(PNG_MAGIC)).toBe(true);
      expect(buf.subarray(33, 33 + png.length)).toEqual(png);
    });
    // 高德街道子域轮询从 webrd01 开始（国内直达首选），命中即止。
    // B3772：高德是 GCJ-02 → x/y 用换算后的索引（见 b3772 锁8），这里只锁"主机 + 参数形状"。
    expect(outboundMock).toHaveBeenCalledTimes(1);
    const osmUrl = String(outboundMock.mock.calls[0][0]);
    expect(osmUrl).toContain('https://webrd01.is.autonavi.com/appmaptile?');
    expect(osmUrl).toContain('style=7');
    expect(osmUrl).toContain('z=5');
    // 磁盘缓存落盘 {cache_dir}/osm/5/12/8.png
    const cachedFile = path.join(tmpDir, 'v2', 'osm', '5', '12', '8.png');
    expect(fs.existsSync(cachedFile)).toBe(true);
  });

  it('响应缓存：同坐标复查命中（内存+磁盘），不再出站请求', async () => {
    outboundMock.mockResolvedValue(okPng());
    await withServer(async (base, fetcher) => {
      const r1 = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      const r2 = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(outboundMock).toHaveBeenCalledTimes(1); // 仅首查出站
    });
  });

  it('上游全部失败（高德 + 腾讯 + OSM 共 11 源）→ 404', async () => {
    outboundMock.mockResolvedValue(errResp(502));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/osm/3/2/4.png`);
      expect(resp.status).toBe(404);
    });
    expect(outboundMock).toHaveBeenCalledTimes(11); // 高德 webrd01-04 + 腾讯 rt0-3 + OSM a/b/c
  });

  it('高德失败 → 腾讯街道兜底命中 → 200 + image/jpeg（JPEG 透传 + Referer 头）', async () => {
    outboundMock
      .mockResolvedValueOnce(errResp(403)) // 高德 webrd01
      .mockResolvedValueOnce(errResp(403)) // 高德 webrd02
      .mockResolvedValueOnce(errResp(403)) // 高德 webrd03
      .mockResolvedValueOnce(errResp(403)) // 高德 webrd04
      .mockResolvedValueOnce(okJpeg()); // 腾讯 rt0（JPEG 国内兜底）
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/osm/12/3242/1622.png`);
      expect(resp.status).toBe(200);
      expect(resp.headers.get('content-type')).toBe('image/jpeg');
    });
    expect(outboundMock).toHaveBeenCalledTimes(5);
    expect(outboundMock.mock.calls[4][0]).toBe('https://rt0.map.gtimg.com/tile?z=12&x=3242&y=1622&styleid=1');
    // 高德/腾讯请求带防盗链 Referer（模拟浏览器行为）
    const init = outboundMock.mock.calls[0][1] as RequestInit;
    expect((init.headers as Record<string, string>).Referer).toBe('https://www.amap.com/');
  });

  it('上游返回非 PNG（HTML 错误页）→ 视为失败 → 404', async () => {
    outboundMock.mockResolvedValue({
      ok: true,
      status: 200,
      arrayBuffer: async () => new TextEncoder().encode('<html>error page</html>').buffer,
    });
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      expect(resp.status).toBe(404);
    });
    expect(outboundMock).toHaveBeenCalledTimes(11); // 4 高德 + 4 腾讯 + 3 OSM 全部非 PNG
  });

  it('非法参数 → 400 且不出站', async () => {
    await withServer(async (base, fetcher) => {
      for (const bad of ['/api/tiles/osm/25/1/1.png', '/api/tiles/osm/-1/1/1.png', '/api/tiles/osm/2/-1/1.png', '/api/tiles/osm/2/4/0.png', '/api/tiles/osm/abc/1/1.png']) {
        const resp = await fetcher(`${base}${bad}`);
        expect(resp.status).toBe(400);
      }
      expect(outboundMock).not.toHaveBeenCalled();
    });
  });

  it('开关关闭（TILE_PROXY_ENABLED=false）→ 503 且不出站', async () => {
    process.env.TILE_PROXY_ENABLED = 'false';
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      expect(resp.status).toBe(503);
      expect(outboundMock).not.toHaveBeenCalled();
    });
  });
});

describe('GET /api/tiles/satellite/:z/:x/:y.png', () => {
  const outboundMock = vi.fn();
  let tmpDir = '';

  beforeEach(() => {
    outboundMock.mockReset();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tile-cache-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    // CONFIG_FILE 隔离：防读机器本地 config.json（含 tiandituKey 等影响上游链断言）
    process.env.CONFIG_FILE = path.join(tmpDir, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
    clearTileProxyCache();
    setTileOutboundForTest(outboundMock);
    resetTileHostHealthForTest(); // B3631
  });
  afterEach(() => {
    delete process.env.TILE_PROXY_ENABLED;
    delete process.env.CONFIG_FILE;
    delete process.env.TILE_PROXY_CACHE_DIR;
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('高德卫星成功 → 200 + image/jpeg（JPEG 透传，国内直达首选）', async () => {
    outboundMock.mockResolvedValue(okJpeg());
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/satellite/5/12/8.png`);
      expect(resp.status).toBe(200);
      expect(resp.headers.get('content-type')).toBe('image/jpeg');
    });
    expect(outboundMock).toHaveBeenCalledTimes(1);
    expect(String(outboundMock.mock.calls[0][0])).toContain('https://webst01.is.autonavi.com/appmaptile?style=6&');
    // 磁盘缓存落盘（JPEG 内容按 .png 后缀存储，格式由内容魔数判定）
    expect(fs.existsSync(path.join(tmpDir, 'v2', 'satellite', '5', '12', '8.png'))).toBe(true);
  });

  it('高德卫星失败 → Esri 成功 → 200（不再降级 OSM——OSM 是街道图且官方禁止代理瓦片）', async () => {
    outboundMock
      .mockResolvedValueOnce(errResp(500)) // 高德 webst01
      .mockResolvedValueOnce(errResp(500)) // 高德 webst02
      .mockResolvedValueOnce(errResp(500)) // 高德 webst03
      .mockResolvedValueOnce(errResp(500)) // 高德 webst04
      .mockResolvedValueOnce(okPng()); // Esri 成功
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/satellite/5/12/8.png`);
      expect(resp.status).toBe(200);
      expect(resp.headers.get('content-type')).toBe('image/png');
    });
    expect(outboundMock).toHaveBeenCalledTimes(5);
    expect(outboundMock.mock.calls[4][0]).toBe(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/5/8/12',
    );
  });

  it('高德 + Esri 全部失败 → 404（卫星链不降级 OSM）', async () => {
    outboundMock.mockResolvedValue(errResp(502));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/satellite/5/12/8.png`);
      expect(resp.status).toBe(404);
    });
    expect(outboundMock).toHaveBeenCalledTimes(5); // 高德 webst01-04 + Esri
    // 卫星链不含 OSM（避免 OSM policy 警告/403）
    for (const call of outboundMock.mock.calls) {
      expect(String(call[0])).not.toContain('openstreetmap.org');
    }
  });
});

/**
 * B4024d — `/api/geo/geocode` 的 4 个用例已**迁到 `tests/server/geo_proxy.test.ts`**。
 *
 * 原因：那些用例测的是 `tileProxyRouter` 里的同名路由，而它**永不命中**
 * （`geoProxyRouter` 在 server.ts 更早注册）⇒ 保护的是一条从未在生产执行的实现。
 * B4024 删除了这段死代码，并把能力断言搬到真 router 上。
 */


describe('限流：/api/tiles 复用 RATE_LIMITS.geo 语义（429）', () => {
  it('窗口内超限 → 429 + Retry-After', async () => {
    const outboundMock = vi.fn().mockResolvedValue(okPng());
    clearTileProxyCache();
    setTileOutboundForTest(outboundMock);
    resetTileHostHealthForTest(); // B3631
    const limiter = createRateLimiter({ windowMs: 1000, max: 2, message: '限流测试', now: () => 0 });
    const app = express();
    app.use('/api/tiles', limiter);
    app.use(tileProxyRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const addr = srv.address() as AddressInfo;
    try {
      const base = `http://127.0.0.1:${addr.port}`;
      // 本用例自己起 server（不走 withServer）→ 同样用直连 dispatcher，避免全局污染
      const undici = await import('undici');
      const agent = new undici.Agent();
      const fetcher = ((u: string, i?: RequestInit) =>
        (undici.fetch as unknown as (a: string, b?: RequestInit & { dispatcher?: unknown }) => Promise<Response>)(
          u, { ...i, dispatcher: agent },
        )) as unknown as typeof fetch;
      const r1 = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      const r2 = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      const r3 = await fetcher(`${base}/api/tiles/osm/5/12/8.png`);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      expect(r3.status).toBe(429);
      expect(r3.headers.get('retry-after')).toBeTruthy();
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
      vi.restoreAllMocks();
    }
  });
});

describe('GET /api/tiles/topo/:z/:x/:y.png（OpenTopoMap 地形，z0-17 三子域）', () => {
  const outboundMock = vi.fn();
  let tmpDir = '';

  beforeEach(() => {
    outboundMock.mockReset();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tile-cache-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    // CONFIG_FILE 隔离：防读机器本地 config.json（含 tiandituKey 等影响上游链断言）
    process.env.CONFIG_FILE = path.join(tmpDir, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
    clearTileProxyCache();
    setTileOutboundForTest(outboundMock);
    resetTileHostHealthForTest(); // B3631
  });
  afterEach(() => {
    delete process.env.TILE_PROXY_ENABLED;
    delete process.env.CONFIG_FILE;
    delete process.env.TILE_PROXY_CACHE_DIR;
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('成功 → 200 + image/png + 高德街道首选（国内直达）+ 磁盘缓存落盘', async () => {
    outboundMock.mockResolvedValue(okPng(Buffer.from([9, 9, 9])));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/topo/5/12/8.png`);
      expect(resp.status).toBe(200);
      expect(resp.headers.get('content-type')).toBe('image/png');
      const buf = Buffer.from(await resp.arrayBuffer());
      expect(buf.subarray(33, 36)).toEqual(Buffer.from([9, 9, 9]));
    });
    expect(outboundMock).toHaveBeenCalledTimes(1);
    expect(String(outboundMock.mock.calls[0][0])).toContain('https://webrd01.is.autonavi.com/appmaptile?');
    expect(fs.existsSync(path.join(tmpDir, 'v2', 'topo', '5', '12', '8.png'))).toBe(true);
  });

  it('z 超过 17（OpenTopoMap 上限）→ 400 且不出站', async () => {
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/topo/18/12/8.png`);
      expect(resp.status).toBe(400);
      expect(outboundMock).not.toHaveBeenCalled();
    });
  });

  it('高德 + 腾讯 + OpenTopoMap 全部失败 → 404', async () => {
    outboundMock.mockResolvedValue(errResp(502));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/topo/3/2/4.png`);
      expect(resp.status).toBe(404);
    });
    expect(outboundMock).toHaveBeenCalledTimes(11); // 高德 webrd01-04 + 腾讯 rt0-3 + OpenTopoMap a/b/c
    expect(outboundMock.mock.calls[8][0]).toBe('https://a.tile.opentopomap.org/3/2/4.png');
    expect(outboundMock.mock.calls[9][0]).toBe('https://b.tile.opentopomap.org/3/2/4.png');
    expect(outboundMock.mock.calls[10][0]).toBe('https://c.tile.opentopomap.org/3/2/4.png');
  });
});

describe('GET /api/tiles/terrarium/:z/:x/:y.png（AWS S3 DEM 瓦片，z0-15）', () => {
  const outboundMock = vi.fn();
  let tmpDir = '';

  beforeEach(() => {
    outboundMock.mockReset();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tile-cache-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    // CONFIG_FILE 隔离：防读机器本地 config.json（含 tiandituKey 等影响上游链断言）
    process.env.CONFIG_FILE = path.join(tmpDir, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
    clearTileProxyCache();
    setTileOutboundForTest(outboundMock);
    resetTileHostHealthForTest(); // B3631
  });
  afterEach(() => {
    delete process.env.TILE_PROXY_ENABLED;
    delete process.env.CONFIG_FILE;
    delete process.env.TILE_PROXY_CACHE_DIR;
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('成功 → 200 + image/png + 直连 AWS URL 拼接 + 磁盘缓存落盘', async () => {
    outboundMock.mockResolvedValue(okPng());
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/terrarium/5/12/8.png`);
      expect(resp.status).toBe(200);
      expect(resp.headers.get('content-type')).toBe('image/png');
    });
    expect(outboundMock).toHaveBeenCalledTimes(1);
    expect(outboundMock.mock.calls[0][0]).toBe(
      'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/5/12/8.png',
    );
    expect(fs.existsSync(path.join(tmpDir, 'v2', 'terrarium', '5', '12', '8.png'))).toBe(true);
  });

  it('z 超过 15（Terrarium 上限）→ 400 且不出站', async () => {
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/terrarium/16/1/1.png`);
      expect(resp.status).toBe(400);
      expect(outboundMock).not.toHaveBeenCalled();
    });
  });

  it('上游全失败 → 404（B1000 三镜像依次尝试）', async () => {
    outboundMock.mockResolvedValue(errResp(403));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/terrarium/5/12/8.png`);
      expect(resp.status).toBe(404);
    });
    expect(outboundMock).toHaveBeenCalledTimes(3);
    expect(outboundMock.mock.calls.map((c) => String(c[0]))).toEqual([
      'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/5/12/8.png',
      'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/5/12/8.png',
      'https://elevation-tiles-prod.s3.us-east-1.amazonaws.com/terrarium/5/12/8.png',
    ]);
  });

  it('B1000 故障转移：首镜像失败（生产出站不可达）→ 次镜像成功 → 200', async () => {
    outboundMock
      .mockResolvedValueOnce(errResp(404)) // path-style 端点（生产 stderr 中的失败态）
      .mockResolvedValueOnce(okPng()); // vhost 端点兜底
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/tiles/terrarium/5/12/8.png`);
      expect(resp.status).toBe(200);
      expect(resp.headers.get('content-type')).toBe('image/png');
    });
    expect(outboundMock).toHaveBeenCalledTimes(2);
    expect(String(outboundMock.mock.calls[1][0])).toBe(
      'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/5/12/8.png',
    );
    // 兜底成功亦落盘（缓存键以图层/坐标为准，不区分镜像）
    expect(fs.existsSync(path.join(tmpDir, 'v2', 'terrarium', '5', '12', '8.png'))).toBe(true);
  });
});

describe('POST /api/dem/elevation（Open-Meteo 逐点转发，≤100 点）', () => {
  const outboundMock = vi.fn();
  let tmpDir = '';

  beforeEach(() => {
    outboundMock.mockReset();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tile-cache-'));
    process.env.TILE_PROXY_ENABLED = 'true';
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
    // CONFIG_FILE 隔离：防读机器本地 config.json（含 tiandituKey 等影响上游链断言）
    process.env.CONFIG_FILE = path.join(tmpDir, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
    clearTileProxyCache();
    resetElevationFailStateForTest(); // B417 负缓存跨用例隔离
    setTileOutboundForTest(outboundMock);
    resetTileHostHealthForTest(); // B3631
    // B1190：elevation 兑底链路注入失败 loader——本 describe 零真实 AWS 出站（hermetic）；
    // 兑底成功语义由 b1190_dem_terrarium_fallback.test.ts 专项锁定
    setTerrariumLoaderForTest(async () => null);
  });
  afterEach(() => {
    setTerrariumLoaderForTest(null);
    delete process.env.TILE_PROXY_ENABLED;
    delete process.env.CONFIG_FILE;
    delete process.env.TILE_PROXY_CACHE_DIR;
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it('合法请求 → 200 + elevation 原样透传（body 与直连 Open-Meteo 格式一致）', async () => {
    const up = { elevation: [12.5, -3.25] };
    outboundMock.mockResolvedValue(okJson(up));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/dem/elevation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: [31.23, 30.5], longitude: [121.47, 121.1] }),
      });
      expect(resp.status).toBe(200);
      const body = await resp.json();
      // B3638：成功路径补 source 标记（elevation 本身仍与上游逐字一致，其它字段照旧透传）
      expect(body).toEqual({ ...up, source: 'open-meteo' });
    });
    expect(outboundMock).toHaveBeenCalledTimes(1);
    expect(outboundMock.mock.calls[0][0]).toBe('https://api.open-meteo.com/v1/elevation');
    expect(JSON.parse(outboundMock.mock.calls[0][1].body)).toEqual({
      latitude: [31.23, 30.5],
      longitude: [121.47, 121.1],
    });
  });

  it('非法参数（不等长/空/超100点/非数值）→ 400 且不出站', async () => {
    await withServer(async (base, fetcher) => {
      const cases = [
        { latitude: [1], longitude: [1, 2] },               // 不等长
        { latitude: [], longitude: [] },                     // 空数组
        { latitude: Array(101).fill(1), longitude: Array(101).fill(2) }, // 超 100 点
        { latitude: ['a'], longitude: [1] },                 // 非数值
        { latitude: [Infinity], longitude: [1] },            // 非有限数值
      ];
      for (const body of cases) {
        const resp = await fetcher(`${base}/api/dem/elevation`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        expect(resp.status).toBe(400);
      }
      expect(outboundMock).not.toHaveBeenCalled();
    });
  });

  it('上游 HTTP 失败 → 502', async () => {
    outboundMock.mockResolvedValue(errResp(429));
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/dem/elevation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: [1], longitude: [2] }),
      });
      expect(resp.status).toBe(502);
    });
  });

  it('上游返回格式异常（elevation 缺失/长度不符）→ 502', async () => {
    outboundMock
      .mockResolvedValueOnce(okJson({ elevation: [1] }))   // 长度不符（应 2 点）
      .mockResolvedValueOnce(okJson({ foo: 'bar' }));      // 无 elevation 字段
    await withServer(async (base, fetcher) => {
      for (let i = 0; i < 2; i++) {
        const resp = await fetcher(`${base}/api/dem/elevation`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ latitude: [1, 2], longitude: [3, 4] }),
        });
        expect(resp.status).toBe(502);
      }
    });
  });

  it('B417 负缓存：上游 429 限流 → 502 附因由；冷却期内快败（不再出站）+ retryAfterMs；成功后解除', async () => {
    await withServer(async (base, fetcher) => {
      // 第一次：上游 429 → 502 + 限流标注，负缓存置位
      outboundMock.mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({}) } as unknown as Response);
      const r1 = await fetcher(`${base}/api/dem/elevation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: [1], longitude: [2] }),
      });
      expect(r1.status).toBe(502);
      const b1 = await r1.json() as { error: string };
      expect(b1.error).toContain('429');
      expect(b1.error).toContain('限流');
      expect(elevationFailStateForTest().remainingMs).toBeGreaterThan(0);
      expect(elevationFailStateForTest().note).toContain('限流');

      // 第二次：冷却期内快败，不再出站，附 retryAfterMs
      const r2 = await fetcher(`${base}/api/dem/elevation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: [1], longitude: [2] }),
      });
      expect(r2.status).toBe(502);
      const b2 = await r2.json() as { error: string; retryAfterMs: number };
      expect(b2.retryAfterMs).toBeGreaterThan(0);
      expect(outboundMock).toHaveBeenCalledTimes(1); // 快败：Open-Meteo 不重发（B1190 兑底走 loader 拦截，零出站）

      // 成功后负缓存解除：直接出站并 200
      outboundMock.mockResolvedValueOnce(okJson({ elevation: [7] }));
      resetElevationFailStateForTest();
      const r3 = await fetcher(`${base}/api/dem/elevation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: [1], longitude: [2] }),
      });
      expect(r3.status).toBe(200);
      expect(elevationFailStateForTest().remainingMs).toBe(0);
    });
  });

  it('B417 负缓存：超时类失败（AbortError 路径）附「超时」诊断', async () => {
    outboundMock.mockRejectedValueOnce(Object.assign(new Error('The operation was aborted'), { name: 'AbortError' }));
    // B3626：点缓存是进程级单例 —— 清空以确保本用例真的打到上游（否则可能被前序用例的缓存挡掉）
    elevationCache.clear();
    await withServer(async (base, fetcher) => {
      const resp = await fetcher(`${base}/api/dem/elevation`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: [1], longitude: [2] }),
      });
      expect(resp.status).toBe(502);
      const body = await resp.json() as { error: string };
      expect(body.error).toContain('超时');
      expect(elevationFailStateForTest().note).toContain('超时');
    });
  });
});

describe('地图源策略 currentTileSourcePref / 源链顺序（管理员控制）', () => {
  let cfgTmp = '';
  beforeEach(() => {
    // 与机器本地 config.json 隔离（含 tiandituKey 会插入天地图上游改变链序）
    cfgTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'map-cfg-'));
    process.env.CONFIG_FILE = path.join(cfgTmp, 'config.json');
    fs.writeFileSync(process.env.CONFIG_FILE, '{}', 'utf8');
  });
  afterEach(() => {
    delete process.env.CONFIG_FILE;
    if (cfgTmp) fs.rmSync(cfgTmp, { recursive: true, force: true });
    cfgTmp = '';
  });

  it('默认 auto：osm 国内优先（高德→天地图无 key 不入链→腾讯→OSM）', async () => {
    const { TILE_LAYER_SPECS } = await import('../../server/routes/tile_proxy');
    const urls = TILE_LAYER_SPECS.osm.buildUrls(5, 3, 2);
    expect(urls[0]).toContain('autonavi.com');   // 高德优先
    expect(urls[4]).toContain('gtimg.com');      // 腾讯次之（前 4 条为高德子域）
    expect(urls.some(u => u.includes('openstreetmap.org'))).toBe(true); // OSM 兜底
  });

  it('satellite 默认 auto：高德卫星优先 → Esri（不再含 OSM——卫星链禁 OSM）', async () => {
    const { TILE_LAYER_SPECS } = await import('../../server/routes/tile_proxy');
    const urls = TILE_LAYER_SPECS.satellite.buildUrls(5, 3, 2);
    expect(urls[0]).toContain('autonavi.com');
    expect(urls[4]).toContain('arcgisonline.com');  // 前 4 条为高德子域，索引 4 为 Esri
    expect(urls.some(u => u.includes('openstreetmap.org'))).toBe(false); // 卫星链禁 OSM
  });

  it('global 模式（config.map.tileSource=global）：OSM/Esri 在前，国内兜底', async () => {
    const { loadConfig, saveConfig } = await import('../../server/config_store');
    const globalTmp = fs.mkdtempSync(path.join(os.tmpdir(), 'map-cfg-'));
    process.env.CONFIG_FILE = path.join(globalTmp, 'config.json');
    const orig = loadConfig();
    saveConfig({ ...orig, map: { ...orig.map!, tileSource: 'global' } });
    try {
      const { TILE_LAYER_SPECS } = await import('../../server/routes/tile_proxy');
      const urls = TILE_LAYER_SPECS.osm.buildUrls(5, 3, 2);
      expect(urls[0]).toContain('openstreetmap.org'); // OSM 优先
      expect(urls.some(u => u.includes('autonavi.com'))).toBe(true); // 国内仍兜底
    } finally {
      process.env.CONFIG_FILE = path.join(cfgTmp, 'config.json'); // 还原本 describe 隔离
      fs.rmSync(globalTmp, { recursive: true, force: true });
    }
  });
});
