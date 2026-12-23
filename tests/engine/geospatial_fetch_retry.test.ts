/**
 * geospatial_fetch 失败重试 / key 轮换 / 冷却 测试（离线 mock fetch，不发真实请求）
 *
 * 覆盖步骤 1（外煞数据获取增强）新增行为：
 * - 网络层失败自动重试 2 次（指数退避），HTTP 状态码错误（限流）不重试
 * - 高德 key 校验失败（10009 平台不匹配等）自动排除并轮换，黑名单会话内生效
 * - 失败冷却 5s：冷却期内同一坐标直接返回诊断，不再重复发起全量请求
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fetchGeoSpatialData,
  clearGeoSpatialCache,
  OVERPASS_MIRRORS,
} from '../../src/engine/fengshui/geospatial_fetch';
import {
  fetchDomesticPois,
  clearGeoKeysCache,
  clearGeoKeyBlacklist,
} from '../../src/engine/fengshui/domestic_poi';

// DEM 派生降级 mock（缺省返回空），避免稀疏路径真实拉取 DEM
vi.mock('../../src/engine/fengshui/dem_derived_features', () => ({
  deriveWaterBodiesFromDEM: vi.fn(async () => [] as any[]),
  waterFeaturesToWaterBodies: vi.fn(() => []),
}));

const TARGET: [number, number] = [31.2304, 121.4737];
const LAT_M = 1 / 110540;

const ROAD = {
  type: 'way', id: 1, tags: { highway: 'residential', name: '重试成功路' },
  geometry: [50, 100].map(d => ({ lat: TARGET[0] + d * LAT_M, lon: TARGET[1] })),
};

/** 全镜像 + 代理网络失败的 mock（TypeError），geo_keys.json 可单独分流 */
function networkDownFetch(geoKeys: unknown = { amap: [] }) {
  return vi.fn().mockImplementation(async (url: string) => {
    if (url.includes('/geo_keys.json')) {
      return { ok: true, status: 200, json: async () => geoKeys };
    }
    throw new TypeError('Failed to fetch');
  });
}

describe('geospatial_fetch 失败重试', () => {
  beforeEach(() => {
    // 降级模式：显式开启直连镜像组，保持双通道（镜像并发 + 代理）重试语义
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true');
    clearGeoSpatialCache();
    clearGeoKeysCache();
    clearGeoKeyBlacklist();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('网络层失败自动重试 2 次：前 2 轮全链路失败，第 3 轮镜像成功 → 采用 OSM 数据', async () => {
    let call = 0;
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/geo_keys.json')) {
        return { ok: true, status: 200, json: async () => ({ amap: [] }) };
      }
      call++;
      // 每轮 = 9 镜像 + 1 overpass 代理（并发），前 2 轮 20 个请求全失败，第 3 轮起成功
      if (call > OVERPASS_MIRRORS.length * 2 + 2) {
        return { ok: true, status: 200, json: async () => ({ elements: [ROAD] }) };
      }
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('overpass');
    expect(r.roads).toHaveLength(1);
    expect(r.roads[0].name).toBe('重试成功路');
    // 3 轮 ×（9 镜像 + 1 overpass 代理）+ 第 1 轮国内源配置探测 1 次
    // （loadGeoKeys 成功缓存 10min，第 2/3 轮 fetchDomesticPois 不再 fetch geo_keys）
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length * 3 + 3 + 1);
  });

  it('HTTP 状态码错误（429 限流）不重试，仅 1 轮请求', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: false, status: 429 });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('offline');
    expect(r.warning).toContain('429');
    // 1 轮：9 镜像 + overpass 代理 + 国内源配置探测；HTTP 错误不触发重试
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length + 2);
  });

  it('Overpass 失败但国内源（高德）兜底成功 → 不重试，1 轮即出结果', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/geo_keys.json')) {
        return { ok: true, status: 200, json: async () => ({ amap: ['test-key'] }) };
      }
      if (url.includes('restapi.amap.com')) {
        return {
          ok: true, status: 200,
          json: async () => ({
            status: '1', count: '1',
            pois: [{ id: 'B1', name: '写字楼A', type: '商务写字楼;写字楼', location: `${TARGET[1] + 0.0005},${TARGET[0] + 0.0005}` }],
          }),
        };
      }
      if (url.includes('/api/geo/amap-proxy')) {
        return { ok: false, status: 502, json: async () => ({ error: '代理不可用(测试)' }) };
      }
      throw new TypeError('Failed to fetch'); // Overpass 全镜像 + 代理网络失败
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 500, forceRefresh: true });
    expect(r.source).toBe('domestic');
    expect(r.buildings).toHaveLength(1);
    // 9 镜像 + overpass 代理 + 配置探测 + amap 代理 + 高德直连，国内源成功不再重试
    expect(fetchMock).toHaveBeenCalledTimes(OVERPASS_MIRRORS.length + 4);
  });

  it('失败冷却 5s：冷却期内同坐标直接返回诊断（零新请求），forceRefresh 可绕过', async () => {
    const fetchMock = networkDownFetch();
    vi.stubGlobal('fetch', fetchMock);
    const r1 = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 800 });
    expect(r1.fetchFailed).toBe(true);
    const firstCalls = fetchMock.mock.calls.length;
    // 3 轮全失败 = 3 轮 × 10 + 第 1 轮 geo_keys 配置探测 1 次（后 2 轮缓存命中）
    expect(firstCalls).toBe(OVERPASS_MIRRORS.length * 3 + 3 + 1);
    // 冷却期内：不 forceRefresh → 直接命中 failCache，零新请求
    const r2 = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 800 });
    expect(r2.source).toBe('offline');
    expect(r2.fetchFailed).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(firstCalls);
    // forceRefresh=true 绕过冷却 → 重新全量重试
    const r3 = await fetchGeoSpatialData(TARGET[0], TARGET[1], { radius: 800, forceRefresh: true });
    expect(r3.fetchFailed).toBe(true);
    // r3 全量重试 3 轮 ×（9 镜像 + 1 代理）；geo_keys 仍在 10min 配置缓存内，不再计数
    expect(fetchMock).toHaveBeenCalledTimes(firstCalls + (OVERPASS_MIRRORS.length + 1) * 3);
  });
});

describe('domestic_poi 高德 key 轮换', () => {
  beforeEach(() => {
    // 降级模式：显式开启浏览器直连回退，验证 key 轮换/黑名单逻辑（发布模式零直连不触发此路径）
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true');
    clearGeoKeysCache();
    clearGeoKeyBlacklist();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('key 10009 平台不匹配自动排除并轮换：坏 key 仅尝试 1 次，好 key 兜底成功', async () => {
    const badCalls = { n: 0 };
    const goodCalls = { n: 0 };
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/geo_keys.json')) {
        return { ok: true, status: 200, json: async () => ({ amap: ['bad-key', 'good-key'] }) };
      }
      if (url.includes('/api/geo/amap-proxy')) {
        return { ok: false, status: 502, json: async () => ({ error: '代理不可用(测试)' }) };
      }
      if (url.includes('restapi.amap.com')) {
        if (url.includes('bad-key')) {
          badCalls.n++;
          return { ok: true, status: 200, json: async () => ({ status: '0', infocode: '10009', info: 'USERKEY_PLAT_NOMATCH' }) };
        }
        goodCalls.n++;
        return {
          ok: true, status: 200,
          json: async () => ({
            status: '1', count: '1',
            pois: [{ id: 'B1', name: '商场', type: '购物服务;商场', location: `${TARGET[1]},${TARGET[0]}` }],
          }),
        };
      }
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchMock);
    // 第一次：坏 key 10009 → 排除后重试好 key 成功
    const r1 = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 8000);
    expect('pois' in r1 && r1.pois.length).toBe(1);
    expect(badCalls.n).toBe(1);
    expect(goodCalls.n).toBe(1);
    // 第二次：黑名单生效，坏 key 不再被请求（轮换）
    const r2 = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 8000);
    expect('pois' in r2).toBe(true);
    expect(badCalls.n).toBe(1); // 坏 key 未被再次请求
    expect(goodCalls.n).toBe(2);
    // 清黑名单（"重新检测"）→ 坏 key 恢复尝试
    clearGeoKeyBlacklist();
    const r3 = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 8000);
    expect('pois' in r3).toBe(true);
    expect(badCalls.n).toBe(2);
  });

  it('全部 key 网络失败（无 key 级错误）→ 不轮换不重试，直接聚合报错', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('/geo_keys.json')) {
        return { ok: true, status: 200, json: async () => ({ amap: ['k1', 'k2'] }) };
      }
      if (url.includes('/api/geo/amap-proxy')) {
        return { ok: false, status: 502, json: async () => ({ error: '代理不可用(测试)' }) };
      }
      throw new TypeError('Failed to fetch');
    });
    vi.stubGlobal('fetch', fetchMock);
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 8000);
    expect('error' in r).toBe(true);
    // 配置 1 + 代理 1 + 2 key 直连（均网络失败，无 key 级错误 → 单轮结束）
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });
});
