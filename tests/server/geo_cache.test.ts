/**
 * geo_cache_store 网格持久缓存 + geo_proxy 网格快路径测试
 * （离线：注入 outbound，不起真实出站请求；缓存目录重定向临时目录）
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import type { AddressInfo } from 'net';
import {
  geoProxyRouter,
  setOutboundForTest,
  clearGeoProxyCache,
  SERVER_OVERPASS_MIRRORS,
} from '../../server/routes/geo_proxy';
import {
  parseOverpassQL, categoryFingerprint, cellKeysFor, cellBboxOf,
  storeIntoCells, isFullyCovered, missingCells, collectElements, mergeElements,
  loadCell, geoCacheStats, setGeoCacheDirForTest, clearGeoCacheForTest,
  stopGeoSweepTimer, MAX_QUERY_CELLS,
  type Bbox,
} from '../../server/geo_cache_store';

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

// 与客户端 geospatial_fetch.buildOverpassQL 同构（约 110m×110m 小 bbox，覆盖单元 ≤ MAX_QUERY_CELLS）
const SMALL_BBOX: Bbox = [31.2305, 121.4705, 31.2315, 121.4715];
const WHITELIST_QL = `[out:json][timeout:20];(node["amenity"="school"](${SMALL_BBOX.join(',')}));out body geom center;`;
// 大 bbox（覆盖单元远超 MAX_QUERY_CELLS → 整 ql 出站兜底）
const BIG_BBOX: Bbox = [31.2, 121.4, 31.26, 121.5];
const BIG_QL = `[out:json][timeout:20];(node["amenity"="school"](${BIG_BBOX.join(',')}));out body geom center;`;

describe('geo_cache_store：白名单解析与覆盖判定', () => {
  let tmpDir = '';
  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'geo-cache-'));
    clearGeoCacheForTest();
    setGeoCacheDirForTest(tmpDir);
  });
  afterEach(() => {
    clearGeoCacheForTest();
    stopGeoSweepTimer();
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('parseOverpassQL：白名单 ql → bbox 与 tags', () => {
    const parsed = parseOverpassQL(WHITELIST_QL);
    expect(parsed).not.toBeNull();
    expect(parsed!.bbox).toEqual(SMALL_BBOX);
    expect(parsed!.tags).toEqual(['node["amenity"="school"]']);
  });

  it('parseOverpassQL：非白名单返回 null', () => {
    expect(parseOverpassQL('[out:json][timeout:20];(node["place"]);out;')).toBeNull(); // 无 bbox
    expect(parseOverpassQL('')).toBeNull();
    expect(parseOverpassQL('not a ql')).toBeNull();
    // 子查询 bbox 不一致
    expect(parseOverpassQL('[out:json][timeout:20];(node["x"](1,2,3,4);way["x"](1,2,3,5));out body geom center;')).toBeNull();
  });

  it('storeIntoCells：空结果 covered 带 partial（短 TTL 防污染，不参与完整命中）', () => {
    const fp = categoryFingerprint(['node["amenity"="school"]']);
    const keys = cellKeysFor(SMALL_BBOX);
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.length).toBeLessThanOrEqual(MAX_QUERY_CELLS); // 守卫：路由级增量补齐测试依赖
    // 空结果防污染（用户实测：207/338 单元为 0 要素被 24h 误标已覆盖，短路真实数据）：
    // 整请求 0 要素时 covered 矩形带 partial 标记（15min 短 TTL），镜像偶发空响应不再长期缓存
    const written = storeIntoCells(fp, SMALL_BBOX, { elements: [] }, false);
    expect(written).toBe(keys.length);
    for (const key of keys) {
      const cell = loadCell(fp, key);
      expect(cell).not.toBeNull();
      expect(cell!.covered.length).toBe(1);
      expect(cell!.covered[0]).toMatchObject({ s: SMALL_BBOX[0], w: SMALL_BBOX[1], n: SMALL_BBOX[2], e: SMALL_BBOX[3], partial: true });
    }
    const cells = new Map(keys.map(k => [k, loadCell(fp, k)!]));
    expect(isFullyCovered(cells, SMALL_BBOX)).toBe(false); // partial 不命中 → 后续重新出站验证
    expect(missingCells(SMALL_BBOX, cells).length).toBeGreaterThan(0);
  });

  it('storeIntoCells：要素仅写入相交单元，bbox 外要素不写', () => {
    const fp = categoryFingerprint(['node["place"]']);
    const node = { type: 'node', id: 7, lat: 31.231, lon: 121.471, tags: { name: '测试' } };
    const outside = { type: 'node', id: 8, lat: 31.0, lon: 121.0 };
    storeIntoCells(fp, SMALL_BBOX, { elements: [node, outside] }, false);
    const cells = new Map(cellKeysFor(SMALL_BBOX).map(k => [k, loadCell(fp, k)!]));
    const merged = collectElements(cells);
    expect(merged.some(e => e.id === 7)).toBe(true);
    expect(merged.some(e => e.id === 8)).toBe(false);
  });

  it('截断响应 partial 不参与完整命中；有要素的非截断结果才完整命中', () => {
    const fp = categoryFingerprint(['node["x"]']);
    storeIntoCells(fp, SMALL_BBOX, { elements: [] }, true);
    const cells1 = new Map(cellKeysFor(SMALL_BBOX).map(k => [k, loadCell(fp, k)!]));
    expect(isFullyCovered(cells1, SMALL_BBOX)).toBe(false); // partial 不命中
    expect(missingCells(SMALL_BBOX, cells1).length).toBeGreaterThan(0);
    // 有要素的非截断查询补齐后命中（空结果现在也标 partial，不再作为完整命中凭据）
    storeIntoCells(fp, SMALL_BBOX, { elements: [{ type: 'node', id: 9, lat: (SMALL_BBOX[0] + SMALL_BBOX[2]) / 2, lon: (SMALL_BBOX[1] + SMALL_BBOX[3]) / 2 }] }, false);
    const cells2 = new Map(cellKeysFor(SMALL_BBOX).map(k => [k, loadCell(fp, k)!]));
    expect(isFullyCovered(cells2, SMALL_BBOX)).toBe(true);
  });

  it('mergeElements：按 type/id 去重，新数据覆盖旧', () => {
    const a = { type: 'node', id: 1, lat: 1, tags: { name: '旧' } };
    const b = { type: 'node', id: 1, lat: 2, tags: { name: '新' } };
    const c = { type: 'node', id: 2, lat: 3 };
    const merged = mergeElements([a], [b, c]);
    expect(merged).toHaveLength(2);
    expect(merged.find(e => e.id === 1)?.lat).toBe(2);
  });

  it('geoCacheStats：落盘单元进入磁盘统计', () => {
    const fp = categoryFingerprint(['node["amenity"="school"]']);
    storeIntoCells(fp, SMALL_BBOX, { elements: [{ type: 'node', id: 5, lat: 31.231, lon: 121.471 }] }, false);
    const stats = geoCacheStats();
    expect(stats.cells).toBeGreaterThan(0);
    expect(stats.elements).toBe(1);
    expect(stats.categories[fp]?.cells).toBeGreaterThan(0);
  });
});

describe('geo_proxy 网格缓存快路径（HTTP）', () => {
  const outboundMock = vi.fn();
  let tmpDir = '';
  beforeEach(() => {
    outboundMock.mockReset();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'geo-proxy-'));
    clearGeoCacheForTest();
    setGeoCacheDirForTest(tmpDir);
    clearGeoProxyCache(); // 防内存缓存跨用例泄漏
    setOutboundForTest(outboundMock);
  });
  afterEach(() => {
    clearGeoCacheForTest();
    stopGeoSweepTimer();
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  const postQl = (ql: string) => ({
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ql }),
  });

  it('白名单首次请求单元补齐出站，后续零出站（内存缓存 + 网格 isFullyCovered 双命中）', async () => {
    const overpassJson = { elements: [{ type: 'node', id: 1, lat: 31.231, lon: 121.471, tags: { name: '一中' } }] };
    outboundMock.mockResolvedValue(okJson(overpassJson));
    await withServer(async base => {
      const r1 = await fetch(`${base}/api/geo/overpass-proxy`, postQl(WHITELIST_QL));
      expect(r1.status).toBe(200);
      const b1 = await r1.json();
      expect(b1.elements).toBeDefined();
      expect(b1.elements.length).toBeGreaterThan(0);
      const callsAfterFirst = outboundMock.mock.calls.length;
      expect(callsAfterFirst).toBeGreaterThan(0);

      // 二次同 ql：内存缓存命中 → 零出站
      const r2 = await fetch(`${base}/api/geo/overpass-proxy`, postQl(WHITELIST_QL));
      expect(r2.status).toBe(200);
      expect(outboundMock.mock.calls.length).toBe(callsAfterFirst);

      // 三次换 timeout 数字（内存缓存 miss）→ 网格 isFullyCovered 命中 → 仍零出站
      const ql3 = WHITELIST_QL.replace('[timeout:20]', '[timeout:21]');
      const r3 = await fetch(`${base}/api/geo/overpass-proxy`, postQl(ql3));
      expect(r3.status).toBe(200);
      const b3 = await r3.json();
      expect(b3.elements).toBeDefined();
      expect(outboundMock.mock.calls.length).toBe(callsAfterFirst);
    });
  });

  it('single-flight：并发同 ql → 仅一次单元补齐轮询', async () => {
    outboundMock.mockResolvedValue(okJson({ elements: [{ type: 'node', id: 3, lat: 31.231, lon: 121.471 }] }));
    await withServer(async base => {
      const [r1, r2] = await Promise.all([
        fetch(`${base}/api/geo/overpass-proxy`, postQl(WHITELIST_QL)),
        fetch(`${base}/api/geo/overpass-proxy`, postQl(WHITELIST_QL)),
      ]);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
    });
    // 缺失单元 × 镜像数 = 出站次数（single-flight：并发请求共享同一补齐 Promise，未重复出站）；B2454：镜像数动态取 SERVER_OVERPASS_MIRRORS.length（B1628 移除 osm.ch 后 9→8，硬编码 9 已漂移）
    expect(outboundMock.mock.calls.length).toBe(cellKeysFor(SMALL_BBOX).length * SERVER_OVERPASS_MIRRORS.length);
  });

  it('白名单截断响应 → 带 truncated 标记；二次请求仍出站（partial 不参与命中）', async () => {
    const overpassJson = {
      elements: [{ type: 'node', id: 2, lat: 31.231, lon: 121.471 }],
      truncated: true,
      remark: 'runtime error: Query timed out',
    };
    outboundMock.mockResolvedValue(okJson(overpassJson));
    await withServer(async base => {
      const r1 = await fetch(`${base}/api/geo/overpass-proxy`, postQl(WHITELIST_QL));
      expect(r1.status).toBe(200);
      const b1 = await r1.json();
      expect(b1.truncated).toBe(true);
      const callsAfterFirst = outboundMock.mock.calls.length;

      // 换 timeout 数字绕过内存缓存：partial 不参与命中 → 重新补齐出站
      const ql2 = WHITELIST_QL.replace('[timeout:20]', '[timeout:22]');
      const r2 = await fetch(`${base}/api/geo/overpass-proxy`, postQl(ql2));
      expect(r2.status).toBe(200);
      const b2 = await r2.json();
      expect(b2.truncated).toBe(true);
      expect(outboundMock.mock.calls.length).toBeGreaterThan(callsAfterFirst);
    });
  });

  it('覆盖单元超 MAX_QUERY_CELLS → 整 ql 出站兜底（一次轮询全部镜像，原始 JSON 透传）', async () => {
    expect(cellKeysFor(BIG_BBOX).length).toBeGreaterThan(MAX_QUERY_CELLS); // 守卫
    const overpassJson = { elements: [{ type: 'node', id: 9, lat: 31.23, lon: 121.47 }], generator: 'overpass-api.de' };
    outboundMock.mockResolvedValue(okJson(overpassJson));
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, postQl(BIG_QL));
      expect(resp.status).toBe(200);
      expect(await resp.json()).toEqual(overpassJson); // 原始透传（非本地网格组装）
    });
    expect(outboundMock).toHaveBeenCalledTimes(SERVER_OVERPASS_MIRRORS.length); // 整 ql 仅轮询一次（B2454：镜像数动态化）
  });

  it('非白名单 ql → 原路径整 ql 轮询（缓存降级不阻断请求）', async () => {
    outboundMock.mockResolvedValue(okJson({ elements: [] }));
    await withServer(async base => {
      const resp = await fetch(`${base}/api/geo/overpass-proxy`, postQl('[out:json][timeout:20];(node["place"]);out;'));
      expect(resp.status).toBe(200);
    });
    expect(outboundMock).toHaveBeenCalledTimes(SERVER_OVERPASS_MIRRORS.length); // B2454：镜像数动态化
  });
});
