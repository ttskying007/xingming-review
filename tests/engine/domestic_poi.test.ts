/**
 * domestic_poi 国内地理数据源测试（离线 mock fetch，不发真实请求）
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fetchDomesticPois,
  loadGeoKeys,
  clearGeoKeysCache,
} from '../../src/engine/fengshui/domestic_poi';

const TARGET: [number, number] = [39.9, 116.4];

/** mock fetch：/geo_keys.json 返回配置；/api/geo/amap-proxy 按 proxyMode；其余 URL 走 handler */
function stubFetchWithConfig(
  amapKeys: string[],
  handler: (url: string) => Promise<unknown>,
  proxyMode: 'fail' | 'success' = 'fail',
) {
  const fetchMock = vi.fn(async (url: string) => {
    if (url.includes('/geo_keys.json')) {
      return { ok: true, status: 200, json: async () => ({ amap: amapKeys }) };
    }
    if (url.includes('/api/geo/amap-proxy')) {
      if (proxyMode === 'fail') {
        return { ok: false, status: 502, json: async () => ({ error: '代理不可用(测试)' }) };
      }
      return {
        ok: true, status: 200,
        json: async () => ({
          status: '1', count: '1',
          pois: [{ id: 'P1', name: '代理POI', type: '商务住宅;住宅小区', location: '116.4,39.9' }],
        }),
      };
    }
    return handler(url);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('loadGeoKeys / clearGeoKeysCache', () => {
  beforeEach(() => {
    clearGeoKeysCache();
    // loadGeoKeys 仅降级模式（浏览器直连高德）读取 /geo_keys.json；发布模式默认零请求
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('配置文件含 key → 读取成功；二次读取命中缓存不再请求', async () => {
    const fetchMock = stubFetchWithConfig(['key-a', 'key-b'], async () => {
      throw new Error('unexpected');
    });
    const keys = await loadGeoKeys();
    expect(keys).toEqual({ amap: ['key-a', 'key-b'] });
    const again = await loadGeoKeys();
    expect(again).toEqual({ amap: ['key-a', 'key-b'] });
    // 仅首次发配置请求（10min 缓存）
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('配置缺失（404）→ 空配置且不缓存（下次重试）', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 404 }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await loadGeoKeys()).toEqual({ amap: [] });
    expect(await loadGeoKeys()).toEqual({ amap: [] });
    expect(fetchMock).toHaveBeenCalledTimes(2); // 失败不缓存
  });

  it('配置含非法项 → 仅保留非空字符串 key', async () => {
    stubFetchWithConfig(['valid', '', 123 as unknown as string], async () => {
      throw new Error('unexpected');
    });
    expect(await loadGeoKeys()).toEqual({ amap: ['valid'] });
  });

  it('clearGeoKeysCache → 清除缓存后重新请求配置', async () => {
    const fetchMock = stubFetchWithConfig(['key-a'], async () => {
      throw new Error('unexpected');
    });
    await loadGeoKeys();
    clearGeoKeysCache();
    await loadGeoKeys();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('发布模式（默认）：loadGeoKeys 零请求 /geo_keys.json（红线6 key 不进浏览器网络栈）', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', '');
    const fetchMock = stubFetchWithConfig(['key-a'], async () => {
      throw new Error('unexpected');
    });
    const keys = await loadGeoKeys();
    expect(keys).toEqual({ amap: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('fetchDomesticPois', () => {
  beforeEach(() => {
    clearGeoKeysCache();
    // 发布模式默认（客户端零直连）：代理失败透传服务端诊断，不直连高德；
    // 依赖直连回退的用例内显式切降级模式（VITE_GEO_DIRECT_FALLBACK=true）
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', '');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('发布模式无 key：服务端代理失败 → 透传 502 诊断（零 /geo_keys.json 请求）', async () => {
    const fetchMock = stubFetchWithConfig([], async () => {
      throw new Error('unexpected');
    });
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('error' in r).toBe(true);
    // 发布模式跳过客户端 key 预检，直接走代理；代理（mock 返回 502）→ 透传诊断
    // 仅代理 1 次，零 /geo_keys.json 请求
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('服务端代理成功 → 直接采用代理结果（零 /geo_keys.json 请求）', async () => {
    const fetchMock = stubFetchWithConfig(['dummy-key'], async () => {
      throw new Error('unexpected');
    }, 'success');
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('pois' in r).toBe(true);
    if ('pois' in r) {
      expect(r.source).toBe('amap');
      expect(r.pois).toHaveLength(1);
      expect(r.pois[0].name).toBe('代理POI');
    }
    // 发布模式跳过客户端 key 预检，仅代理 1 次
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('发布模式：代理失败 → 透传服务端诊断，零直连（fetchMock 仅代理 1 次）', async () => {
    const fetchMock = stubFetchWithConfig(['dummy-key'], async () => {
      throw new Error('发布模式不应发生浏览器直连请求');
    });
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('error' in r).toBe(true);
    if ('error' in r) expect(r.error).toContain('代理不可用');
    // 发布模式跳过客户端 key 预检，仅代理 1 次（代理失败即透传诊断返回，零直连）
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('降级模式：单 key 直连成功 → POI 归一化（location 解析/距离自算/类别前缀）', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true'); // 降级模式允许浏览器直连回退
    const fetchMock = stubFetchWithConfig(['test-key'], async (url: string) => {
      expect(url).toContain('key=test-key');
      return {
        ok: true, status: 200,
        json: async () => ({
          status: '1', count: '2',
          pois: [
            { id: 'B0001', name: '中心点商场', type: '购物服务;商场', location: '116.4,39.9' },
            { id: 'B0002', name: '某某小区', type: '商务住宅;住宅小区', location: '116.41,39.901' },
          ],
        }),
      };
    });
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('pois' in r).toBe(true);
    if ('pois' in r) {
      expect(r.source).toBe('amap');
      expect(r.pois).toHaveLength(2);
      // location 是 "lng,lat"，归一化为 [lat, lng]
      expect(r.pois[0].position).toEqual([39.9, 116.4]);
      expect(r.pois[0].distance).toBe(0);
      expect(r.pois[0].category).toBe('购物服务');
      expect(r.pois[1].distance).toBeGreaterThan(0);
    }
    // 配置 1 + 代理 1 + POI 1（代理失败→降级模式回退直连）
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('降级模式：多 key 并发：key1 失败 key2 成功 → 采用成功结果（冗余语义）', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true'); // 降级模式允许浏览器直连回退
    const fetchMock = stubFetchWithConfig(['bad-key', 'good-key'], async (url: string) => {
      if (url.includes('key=bad-key')) {
        return { ok: true, status: 200, json: async () => ({ status: '0', infocode: '10003', info: 'INVALID_USER_KEY' }) };
      }
      return {
        ok: true, status: 200,
        json: async () => ({
          status: '1', count: '1',
          pois: [{ id: 'B1', name: '好keyPOI', type: '商务住宅;住宅小区', location: '116.4,39.9' }],
        }),
      };
    });
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('pois' in r).toBe(true);
    if ('pois' in r) {
      expect(r.pois).toHaveLength(1);
      expect(r.pois[0].name).toBe('好keyPOI');
    }
    // 代理 1 + 配置 1 + 两个 key 各 1 请求（回退直连并发）
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it('降级模式：全部 key 失败 → 聚合错误（含各 key 失败原因）', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true'); // 降级模式允许浏览器直连回退
    stubFetchWithConfig(['key-a', 'key-b'], async (url: string) => {
      if (url.includes('key=key-a')) return { ok: true, status: 200, json: async () => ({ status: '0', infocode: '10003' }) };
      return { ok: false, status: 403 };
    });
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('error' in r).toBe(true);
    if ('error' in r) {
      expect(r.error).toContain('10003');
      expect(r.error).toContain('403');
    }
  });

  it('降级模式：高德业务失败（status=0）→ error 透出 infocode', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true'); // 降级模式允许浏览器直连回退
    stubFetchWithConfig(['test-key'], async () => ({
      ok: true, status: 200,
      json: async () => ({ status: '0', infocode: '10001', info: 'INVALID_USER_KEY' }),
    }));
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('error' in r).toBe(true);
    if ('error' in r) expect(r.error).toContain('10001');
  });

  it('降级模式：高德超时（AbortError）→ error 含超时', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true'); // 降级模式允许浏览器直连回退
    stubFetchWithConfig(['test-key'], async () => {
      throw new DOMException('aborted', 'AbortError');
    });
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('error' in r).toBe(true);
    if ('error' in r) expect(r.error).toContain('超时');
  });

  it('降级模式：高德网络失败 → error 含网络失败', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true'); // 降级模式允许浏览器直连回退
    stubFetchWithConfig(['test-key'], async () => {
      throw new TypeError('Failed to fetch');
    });
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('error' in r).toBe(true);
    if ('error' in r) expect(r.error).toContain('网络失败');
  });

  it('降级模式：location 无效的 POI 被过滤', async () => {
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true'); // 降级模式允许浏览器直连回退
    stubFetchWithConfig(['test-key'], async () => ({
      ok: true, status: 200,
      json: async () => ({
        status: '1', count: '2',
        pois: [
          { id: 'B0001', name: '正常POI', type: '购物服务;商场', location: '116.4,39.9' },
          { id: 'B0002', name: '坏坐标POI', type: '商务住宅;住宅小区', location: 'bad,coords' },
        ],
      }),
    }));
    const r = await fetchDomesticPois(TARGET[0], TARGET[1], 500, 5000);
    expect('pois' in r).toBe(true);
    if ('pois' in r) expect(r.pois).toHaveLength(1);
  });
});
