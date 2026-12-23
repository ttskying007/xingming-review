/**
 * geospatial_fetch OSM 查询服务测试（离线 mock fetch，不发真实请求）
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  calculateDistance,
  pointToLineDistance,
  pointToPathDistance,
  fetchGeoSpatialData,
  clearGeoSpatialCache,
  OVERPASS_MIRRORS,
} from '../../src/engine/fengshui/geospatial_fetch';
import { clearGeoKeysCache } from '../../src/engine/fengshui/domestic_poi';

// DEM 派生降级 mock（缺省返回空，单用例内可覆盖验证命中路径），避免稀疏用例真实拉取 DEM
const deriveWaterMock = vi.hoisted(() => vi.fn(async () => [] as any[]));
vi.mock('../../src/engine/fengshui/dem_derived_features', () => ({
  deriveWaterBodiesFromDEM: deriveWaterMock,
  waterFeaturesToWaterBodies: vi.fn(() => []),
}));

const TARGET: [number, number] = [31.2304, 121.4737];
const LAT_M = 1 / 110540;

describe('几何工具函数', () => {
  it('calculateDistance：正北 100m 误差 <1m', () => {
    const d = calculateDistance(TARGET, [TARGET[0] + 100 * LAT_M, TARGET[1]]);
    expect(Math.abs(d - 100)).toBeLessThan(1); // Haversine vs 平面近似允许亚米级系统差
  });

  it('pointToLineDistance：点到线段垂距与最近点', () => {
    // 东西向线段在店铺北侧 50m
    const a: [number, number] = [TARGET[0] + 50 * LAT_M, TARGET[1] - 0.01];
    const b: [number, number] = [TARGET[0] + 50 * LAT_M, TARGET[1] + 0.01];
    const r = pointToLineDistance(TARGET, a, b);
    expect(r.distance).toBeCloseTo(50, 0);
    expect(r.closestPoint[0]).toBeCloseTo(TARGET[0] + 50 * LAT_M, 6);
  });

  it('pointToPathDistance：折线最近距离', () => {
    const path: [number, number][] = [200, 120, 60, 150].map(
      d => [TARGET[0] + d * LAT_M, TARGET[1]] as [number, number]);
    expect(pointToPathDistance(TARGET, path)).toBeCloseTo(60, 0);
  });
});

describe('fetchGeoSpatialData', () => {
  beforeEach(() => {
    // 降级模式：显式开启直连镜像组，保持双通道（镜像并发 + 代理）测试语义
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true');
    clearGeoSpatialCache();
    clearGeoKeysCache(); // 防 domestic_poi 配置缓存跨用例泄漏
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('无效坐标（0,0 / NaN）→ 不发请求，返回 warning', async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const r1 = await fetchGeoSpatialData(0, 0);
    const r2 = await fetchGeoSpatialData(NaN, 121);
    expect(r1.warning).toContain('坐标无效');
    expect(r2.warning).toContain('坐标无效');
    expect(r1.roads).toEqual([]);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('网络异常 → 降级空要素 + warning，不抛异常', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network down')));
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('offline');
    expect(r.warning).toContain('网络异常');
    expect(r.roads).toEqual([]);
  });

  it('HTTP 非 200 → 降级 + 服务异常 warning', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }));
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('offline');
    expect(r.warning).toContain('429');
  });

  it('正常响应 → 解析道路/铁塔并按距离升序，半径 500m 内', async () => {
    const mkGeom = (dists: number[]) => dists.map(d => ({ lat: TARGET[0] + d * LAT_M, lon: TARGET[1] }));
    const overpassJson = {
      elements: [
        { type: 'way', id: 1, tags: { highway: 'primary', name: '远路' }, geometry: mkGeom([300, 350, 400]) },
        { type: 'way', id: 2, tags: { highway: 'residential', name: '近路' }, geometry: mkGeom([40, 80, 120]) },
        { type: 'way', id: 3, tags: { highway: 'service' }, geometry: mkGeom([700, 800]) }, // 超半径
        { type: 'node', id: 4, tags: { power: 'tower' }, lat: TARGET[0] + 150 * LAT_M, lon: TARGET[1] },
      ],
    };
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => overpassJson,
    }));
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('overpass');
    expect(r.roads).toHaveLength(2);
    expect(r.roads[0].name).toBe('近路'); // 距离升序
    expect(r.roads.every(rd => rd.distance <= 500)).toBe(true);
    expect(r.towers).toHaveLength(1);
    expect(r.towers[0].towerType).toBe('pylon');
  });

  it('数据稀疏（空 elements）→ 扩半径重查仍空且 DEM 派生为空，No data warning 含降级链文案', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => ({ elements: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    deriveWaterMock.mockResolvedValueOnce([]);
    // 换个坐标避免命中上一用例写入的缓存
    const r = await fetchGeoSpatialData(-45.1, 170.2, { radius: 1000, forceRefresh: true });
    expect(r.roads).toEqual([]);
    expect(r.warning).toContain('No data');
    expect(r.warning).toContain('2000 m');
    // 首查 + 扩半径重查，每轮并发全部镜像 + overpass 代理；稀疏分支新增国内 POI 合并尝试
    // （+1：domestic 通道的 geo_keys 配置探测——测试环境无 amap key，探测即失败不发起周边检索）
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length * 2 + 2 + 1);
  });

  it('数据稀疏→ DEM 派生水系命中，采用推导水系并标注推测 warning', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => ({ elements: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    deriveWaterMock.mockResolvedValueOnce([{
      id: 'dem-water-0', name: 'DEM派生水系（北方，推测）', waterType: 'stream',
      coordinates: [[-44.9, 170.1], [-44.91, 170.11]], distance: 320,
    }]);
    const r = await fetchGeoSpatialData(-44.9, 170.1, { radius: 1000, forceRefresh: true });
    expect(r.waterBodies).toHaveLength(1);
    expect(r.waterBodies[0].name).toContain('推测');
    expect(r.warning).toContain('DEM');
    expect(r.warning).not.toContain('No data');
  });

  it('首查空→扩半径重查命中要素，采用扩大后结果无 warning', async () => {
    const farRoad = {
      type: 'way', id: 9, tags: { highway: 'primary', name: '远郊公路' },
      geometry: [700, 750, 800].map(d => ({ lat: TARGET[0] + d * LAT_M, lon: TARGET[1] })),
    };
    // 第1次（半径500）解析后超半径被过滤→空；第2次（半径1000）命中
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => ({ elements: [farRoad] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    // 首查 + 扩半径各并发全部镜像 + overpass 代理 + 稀疏分支国内 POI 配置探测 ×1（无 key 即失败）
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length * 2 + 2 + 1);
    expect(r.roads).toHaveLength(1);
    expect(r.roads[0].name).toBe('远郊公路');
    expect(r.radius).toBe(1000); // 采用扩大后的半径
    expect(r.warning).toBeUndefined();
  });

  it('并发镜像轮询：部分镜像 HTTP 500/截断被跳过，任一完整成功即采用', async () => {
    const road = {
      type: 'way', id: 1, tags: { highway: 'residential', name: '镜像路' },
      geometry: [50, 100].map(d => ({ lat: TARGET[0] + d * LAT_M, lon: TARGET[1] })),
    };
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('overpass-api.de')) return { ok: false, status: 500 };
      if (url.includes('kumi.systems')) return { ok: true, status: 200, json: async () => ({ elements: [], remark: 'runtime error: query timed out' }) };
      return { ok: true, status: 200, json: async () => ({ elements: [road] }) };
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('overpass');
    expect(r.roads).toHaveLength(1);
    expect(r.roads[0].name).toBe('镜像路');
    // 并发语义：所有镜像均被尝试 + overpass 代理（amap 代理与配置请求仅 domestic 通道发起）
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length + 1);
    // 截断响应不被采信（remark 含 timed out）
    expect(r.warning).toBeUndefined();
  });

  it('全部镜像返回截断响应 → 采用部分数据并标注不完整 warning（不静默当完整数据）', async () => {
    // 模拟"node 段完整、way 段（道路）被截断丢失"的真实超时场景
    const truncatedJson = {
      elements: [
        { type: 'node', id: 4, tags: { place: 'village', name: '截断村' }, lat: TARGET[0] + 100 * LAT_M, lon: TARGET[1] },
      ],
      remark: 'runtime error: query timed out, use "out center;" instead of "out geom;" for simple queries',
    };
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200, json: async () => truncatedJson,
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    // 截断数据部分可用（建筑保留），但不作为完整数据
    expect(r.buildings).toHaveLength(1);
    expect(r.warning).toContain('不完整');
    expect(r.fetchFailed).toBeUndefined();
  });

  it('二次查询命中缓存（source=cache，不再发请求）', async () => {
    // 非稀疏响应（含铁塔），避免触发扩半径重查干扰计数
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true, status: 200,
      json: async () => ({ elements: [{ type: 'node', id: 7, tags: { power: 'tower' }, lat: 30.5005, lon: 114.3 }] }),
    });
    vi.stubGlobal('fetch', fetchMock);
    await fetchGeoSpatialData(30.5, 114.3, { radius: 800 });
    const again = await fetchGeoSpatialData(30.5, 114.3, { radius: 800 });
    expect(again.source).toBe('cache');
    expect(again.towers).toHaveLength(1);
    // 仅首查并发全部镜像 + overpass 代理（amap 代理与配置请求仅 domestic 通道发起），二次命中缓存零请求
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length + 1);
  });

  it('Overpass 全镜像失败 + 高德已配置 → 国内源兜底（source=domestic，POI 归一化 + 数据性质 warning）', async () => {
    // fetch 按 URL 分流：geo_keys.json 返回配置；Overpass 全网络失败；高德返回 3 个 POI
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/geo_keys.json')) {
        return { ok: true, status: 200, json: async () => ({ amap: ['test-key'] }) };
      }
      if (url.includes('restapi.amap.com')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            status: '1', count: '3',
            pois: [
              { id: 'B1', name: '写字楼A', type: '商务写字楼;写字楼', location: `${TARGET[1] + 0.0005},${TARGET[0] + 0.0005}` },
              { id: 'B2', name: '小区B', type: '商务住宅;住宅小区', location: `${TARGET[1] + 0.001},${TARGET[0]}` },
              { id: 'B3', name: '商场C', type: '购物服务;商场', location: `${TARGET[1] - 0.0003},${TARGET[0]}` },
            ],
          }),
        };
      }
      throw new TypeError('Failed to fetch'); // Overpass 全镜像网络失败
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('domestic');
    expect(r.fetchFailed).toBeUndefined();
    expect(r.buildings).toHaveLength(3);
    // 距离升序 + 中文分类名语义映射（商场C 约25m 最近 → shop 排首）
    expect(r.buildings[0].buildingType).toBe('shop');
    expect(r.buildings[0].distance).toBeLessThan(r.buildings[1].distance);
    expect(r.buildings.some(b => b.buildingType === 'residential')).toBe(true);
    expect(r.buildings.some(b => b.buildingType === 'office')).toBe(true);
    // 诚实化：warning 注明数据性质与几何局限
    expect(r.warning).toContain('国内源');
    expect(r.warning).toContain('路冲/反弓');
    // 并发语义：配置请求 1 + Overpass 全镜像尝试 + 代理通道（overpass 代理 + amap 代理各 1）+ 高德直连 1
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length + 4);
  });

  it('直连全镜像失败 + 服务端代理成功 → 采用代理数据（source=overpass）', async () => {
    const road = {
      type: 'way', id: 1, tags: { highway: 'residential', name: '代理路' },
      geometry: [50, 100].map(d => ({ lat: TARGET[0] + d * LAT_M, lon: TARGET[1] })),
    };
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/api/geo/overpass-proxy')) {
        return { ok: true, status: 200, json: async () => ({ elements: [road] }) };
      }
      if (url.includes('/api/geo/amap-proxy')) {
        return { ok: false, status: 502, json: async () => ({ error: '代理不可用(测试)' }) };
      }
      if (url.includes('/geo_keys.json')) {
        return { ok: true, status: 200, json: async () => ({ amap: [] }) };
      }
      throw new TypeError('Failed to fetch'); // Overpass 直连全镜像网络失败
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('overpass');
    expect(r.fetchFailed).toBeUndefined();
    expect(r.roads).toHaveLength(1);
    expect(r.roads[0].name).toBe('代理路');
  });
});

describe('发布架构（客户端零直连）：Overpass 默认仅走服务端代理', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', ''); // 发布模式：未显式开启直连降级 → 零浏览器直连
    clearGeoSpatialCache();
    clearGeoKeysCache();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('代理成功 → 仅 1 次代理请求，不触碰任何 Overpass 镜像（零直连）', async () => {
    const road = {
      type: 'way', id: 1, tags: { highway: 'residential', name: '代理通道路' },
      geometry: [50, 100].map(d => ({ lat: TARGET[0] + d * LAT_M, lon: TARGET[1] })),
    };
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/api/geo/overpass-proxy')) {
        return { ok: true, status: 200, json: async () => ({ elements: [road] }) };
      }
      throw new TypeError('发布模式不应发起直连请求: ' + url);
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('overpass');
    expect(r.roads).toHaveLength(1);
    expect(r.roads[0].name).toBe('代理通道路');
    expect(fetchMock).toHaveBeenCalledTimes(1); // 仅代理 1 次，镜像组零请求
  });

  it('代理失败 + 国内源未配置 → 3 轮代理重试后降级 offline（零镜像直连/零 geo_keys）', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/geo_keys.json')) {
        return { ok: true, status: 200, json: async () => ({ amap: [] }) };
      }
      throw new TypeError('Failed to fetch'); // 代理通道网络失败
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('offline');
    expect(r.fetchFailed).toBe(true);
    expect(r.warning).toContain('代理通道');
    // 3 轮 × 代理 1 次（红线6：发布模式不向 /geo_keys.json 发请求，key 服务端私有）；零镜像直连
    // 3 轮重试 × (overpass-proxy + amap-proxy 双通道) = 6 次；红线6：发布模式不向 /geo_keys.json 发请求（key 服务端私有）
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls.filter(u => u.includes('geo_keys'))).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(6);
    // 断言所有请求均为本服务端相对路径（代理/配置），无任何第三方直连
    expect(fetchMock.mock.calls.every(([u]) => String(u).startsWith('/'))).toBe(true);
  });
});
