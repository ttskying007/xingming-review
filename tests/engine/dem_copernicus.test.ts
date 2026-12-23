/**
 * Copernicus GLO-30 数据源单测（离线 mock fetch，不发真实请求）
 *
 * 背景：Copernicus DEM GLO-30（30m / ±4m）以 COG GeoTIFF 公开于 AWS 桶
 * （无 CORS 头，浏览器直连被拦截），由 server/routes/dem_proxy.ts 服务端
 * 读取重采样后经 /api/dem/copernicus 以 JSON 返回。本文件覆盖客户端
 * fetchFromCopernicusGl30 的代理请求/数据校验/降级路径。
 *
 * 覆盖：
 * 1. 代理请求 URL（/api/dem/copernicus?west=&south=&east=&north=&width=&height=）
 * 2. 大 bbox 网格受 maxGrid 钳制（width/height 参数 ≤ maxGrid）
 * 3. 元数据 source='copernicus-gl30'、resolution=30、validRate=1
 * 4. fetchTerrainData(highres) 全链路：质量注入 estimatedAccuracy=4（±4m）、
 *    displayName='Copernicus GLO-30'、level='high'（高精度源链 copernicus 优先）
 * 5. 降级路径：HTTP 500 / 数据格式异常 / 有效覆盖 <50% → null
 * 6. Node 端（无 window）返回 null 守卫
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { fetchFromCopernicusGl30, fetchTerrainData } from '../../src/engine/fengshui/dem_client';

const BBOX: [number, number, number, number] = [116.30, 39.90, 116.35, 39.95]; // ~4.3km × 5.5km（北京海淀）

/** 模拟浏览器 window 全局（fetchFromCopernicusGl30 的浏览器守卫） */
function stubWindow() {
  vi.stubGlobal('window', {});
}

/**
 * 注入 fetch mock：解析 /api/dem/copernicus 参数并按 width×height 生成高程数组
 * @param elevation  填充值
 * @param overrides  可覆盖响应字段（如 ok/resolution/validRate）
 */
function stubProxyFetch(elevation = 100, overrides: Record<string, unknown> = {}) {
  const fetchMock = vi.fn(async (url: string) => {
    const u = new URL(url, 'http://localhost');
    // 并行数据源（P0 优化）：terrarium/open-meteo 等非 copernicus 源快速失败，避免真实网络请求导致超时
    if (!u.pathname.startsWith('/api/dem/copernicus')) {
      return { ok: false, status: 404 } as unknown as Response;
    }
    const width = Number(u.searchParams.get('width'));
    const height = Number(u.searchParams.get('height'));
    return {
      ok: true,
      json: async () => ({
        ok: true,
        width,
        height,
        bbox: [0, 0, 0, 0],
        resolution: 30,
        validRate: 1,
        elevations: new Array(width * height).fill(elevation),
        ...overrides,
      }),
    } as unknown as Response;
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Copernicus 代理请求', () => {
  it('请求经本服务代理 /api/dem/copernicus，参数完整', async () => {
    stubWindow();
    const fetchMock = stubProxyFetch();
    const grid = await fetchFromCopernicusGl30(BBOX, 30);
    expect(grid).not.toBeNull();

    const url = String(fetchMock.mock.calls[0][0]);
    expect(url.startsWith('/api/dem/copernicus?')).toBe(true);
    const u = new URL(url, 'http://localhost');
    expect(u.searchParams.get('west')).toBe('116.3');
    expect(u.searchParams.get('south')).toBe('39.9');
    expect(u.searchParams.get('east')).toBe('116.35');
    expect(u.searchParams.get('north')).toBe('39.95');
    expect(Number(u.searchParams.get('width'))).toBeGreaterThan(0);
    expect(Number(u.searchParams.get('height'))).toBeGreaterThan(0);
  });

  it('大 bbox 网格受 maxGrid 钳制（width/height 参数 ≤ maxGrid）', async () => {
    stubWindow();
    const fetchMock = stubProxyFetch();
    // ~55km bbox：若按 30m 分辨率需 >100 格，必须放大像素间距
    const grid = await fetchFromCopernicusGl30([116.0, 39.5, 116.5, 40.0], 30, 100);
    expect(grid).not.toBeNull();
    const u = new URL(String(fetchMock.mock.calls[0][0]), 'http://localhost');
    expect(Number(u.searchParams.get('width'))).toBeLessThanOrEqual(100);
    expect(Number(u.searchParams.get('height'))).toBeLessThanOrEqual(100);
    expect(grid!.width).toBeLessThanOrEqual(100);
    expect(grid!.height).toBeLessThanOrEqual(100);
  });
});

describe('元数据与数据构建', () => {
  it('source=copernicus-gl30、resolution=30、validRate=1、无降级警告', async () => {
    stubWindow();
    stubProxyFetch(100);
    const grid = await fetchFromCopernicusGl30(BBOX, 30);
    expect(grid).not.toBeNull();
    expect(grid!.metadata?.source).toBe('copernicus-gl30');
    expect(grid!.metadata?.actualResolution).toBe(30);
    expect(grid!.metadata?.validRate).toBe(1);
    expect(grid!.metadata?.degraded).toBe(false);
    expect(grid!.resolution).toBe(30);
    expect(grid!.bbox).toEqual(BBOX);
    expect(grid!.data.length).toBe(grid!.width * grid!.height);
  });

  it('fetchTerrainData(highres) 全链路：质量注入 estimatedAccuracy=4 / Copernicus GLO-30 / level=high', async () => {
    stubWindow();
    stubProxyFetch(100);
    const grid = await fetchTerrainData(BBOX, { resolution: 30, source: 'highres', gridSize: 'standard' });
    expect(grid.metadata?.source).toBe('copernicus-gl30');
    expect(grid.metadata?.quality?.source).toBe('Copernicus GLO-30');
    expect(grid.metadata?.quality?.estimatedAccuracy).toBe(4); // ±4m 垂直精度
    expect(grid.metadata?.quality?.level).toBe('high'); // ≤30m 且有效 ≥90%
  });
});

describe('降级路径', () => {
  it('Node 端（无 window 全局）不再被"仅浏览器"守卫短路——会真的去取（B3760）', async () => {
    // 旧实现首行 `if (typeof window === 'undefined') return null;` → 服务端永远拿到合成地形，
    // 而日志只有一行 `copernicus-gl30=null@37ms`（37ms 不是慢，是根本没发请求）。
    // 现在：不注入 window 也要发请求——这里用 stub 证明"发了"，而不是放任它打真实网络。
    const calls: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      calls.push(String(url));
      return { ok: false, status: 502, json: async () => ({ error: 'stub' }) } as unknown as Response;
    }));
    const grid = await fetchFromCopernicusGl30(BBOX, 30);
    expect(grid).toBeNull();                       // 上游失败 → 仍交给下一数据源
    expect(calls.length).toBeGreaterThan(0);       // 但**确实发出了请求**（旧实现这里是 0）
    expect(calls[0]).toMatch(/\/api\/dem\/copernicus/);
    vi.unstubAllGlobals();
  });

  it('代理 HTTP 500 返回 null', async () => {
    stubWindow();
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500 } as unknown as Response)));
    expect(await fetchFromCopernicusGl30(BBOX, 30)).toBeNull();
  });

  it('数据格式异常（elevations 长度不匹配）返回 null', async () => {
    stubWindow();
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ ok: true, width: 2, height: 2, resolution: 30, validRate: 1, elevations: [1, 2] }),
    } as unknown as Response)));
    expect(await fetchFromCopernicusGl30(BBOX, 30)).toBeNull();
  });

  it('有效覆盖 <50%（海洋/极区无数据）返回 null', async () => {
    stubWindow();
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      const u = new URL(url, 'http://localhost');
      const width = Number(u.searchParams.get('width'));
      const height = Number(u.searchParams.get('height'));
      return {
        ok: true,
        json: async () => ({
          ok: true, width, height, bbox: [0, 0, 0, 0], resolution: 30, validRate: 0.3,
          elevations: new Array(width * height).fill(NaN),
        }),
      } as unknown as Response;
    }));
    expect(await fetchFromCopernicusGl30(BBOX, 30)).toBeNull();
  });
});
