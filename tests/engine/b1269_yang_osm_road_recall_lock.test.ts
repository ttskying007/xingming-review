/**
 * B1269：阳宅 OSM 道路乡村召回锁（terrain_feature_service）
 *
 * B1268 姊妹断点（用户 2026-09-30：「不管阳宅还是阴宅」）：阳宅地物识别
 * terrain_feature_service.fetchRoadsFromOSM 原 Overpass 查询仅
 * primary|secondary|tertiary|trunk——乡村居住区路（residential/unclassified）
 * 与田路/机耕道（service/track）全被漏拉，「田地道路网格识别不到」在阳宅
 * 侧同因。本锁钉死：① 查询串含八级 highway 正则；② 主干优先排序后限量
 * 40（防 track 淹没主干道——原 slice(0,20) 直取 OSM 返回序）；③ 道路要素
 * properties 保留 source=osm + 虚水语义（回归）。
 * DEM 瓦片请求（terrarium .png）在 mock 中返回 500 → fetchDEMData 返 null
 * （容错路径），仅 OSM 分支提供道路 elements。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';

const trackWay = {
  type: 'way',
  tags: { highway: 'track', name: '机耕道' },
  geometry: [
    { lat: 30.6601, lon: 104.0701 },
    { lat: 30.6611, lon: 104.0711 },
    { lat: 30.6621, lon: 104.0721 },
  ],
};
const motorwayWay = {
  type: 'way',
  tags: { highway: 'motorway', name: '高速' },
  geometry: [
    { lat: 30.6602, lon: 104.0702 },
    { lat: 30.6612, lon: 104.0712 },
  ],
};

/** DEM 瓦片请求返回 500；OSM 请求返回 elements */
function makeTerrainFetch(elements: unknown[]) {
  return vi.fn(async (url: unknown) => {
    const u = String(url);
    if (u.includes('.png')) return new Response('no dem', { status: 500 });
    return new Response(JSON.stringify({ elements }), { status: 200 });
  });
}

/** 直连分支查询串在 form body（data=...）；代理分支在 JSON body（{ql}） */
function allRequestBodies(mock: { mock: { calls: unknown[][] } }): string {
  return mock.mock.calls
    .map((c) => {
      const arg1 = c[1] as { body?: unknown } | undefined;
      if (arg1 && typeof arg1.body === 'string') return arg1.body;
      return decodeURIComponent(String(arg1?.body ?? arg1 ?? c[0] ?? ''));
    })
    .join('\n');
}

const CFG = (lat: number, lng: number) => ({
  center: { lat, lng },
  radius: 2000,
  modules: ['roads'],
});

describe('B1269 阳宅 OSM 道路乡村召回锁', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('查询串必须含 residential/unclassified/service/track（乡村道路全谱）', async () => {
    const { analyzeTerrainFeatures } = await import('../../src/services/terrain_feature_service.ts');
    const fetchMock = makeTerrainFetch([trackWay, motorwayWay]);
    vi.stubGlobal('fetch', fetchMock);
    const result = await analyzeTerrainFeatures(CFG(30.6601, 104.0701));
    expect(result.features.length).toBeGreaterThan(0);
    const bodies = allRequestBodies(fetchMock);
    expect(bodies).toContain('|service|track)');
    expect(bodies).toContain('residential|unclassified');
  });

  it('主干道优先排序：track 数量多也不淹没 motorway（限量前 40 按等级权重）', async () => {
    const { analyzeTerrainFeatures } = await import('../../src/services/terrain_feature_service.ts');
    // 45 条 track（超旧上限 20、也超新上限 40）+ 1 条 motorway（OSM 返回序殿后）
    const manyTracks = Array.from({ length: 45 }, (_, i) => ({
      type: 'way',
      tags: { highway: 'track' },
      geometry: [
        { lat: 30.66 + i * 0.001, lon: 104.07 },
        { lat: 30.6605 + i * 0.001, lon: 104.0705 },
      ],
    }));
    const fetchMock = makeTerrainFetch([...manyTracks, motorwayWay]);
    vi.stubGlobal('fetch', fetchMock);
    const result = await analyzeTerrainFeatures(CFG(30.6601, 104.0701));
    const roads = result.features.filter((f) => f.type === 'road');
    expect(roads.length).toBe(40); // 限量 40
    expect(roads.some((f) => f.name === '高速')).toBe(true); // 主干道未被淹没
  });

  it('回归：道路要素保留 name/azimuth/length/source=osm/虚水语义', async () => {
    const { analyzeTerrainFeatures } = await import('../../src/services/terrain_feature_service.ts');
    const fetchMock = makeTerrainFetch([motorwayWay]);
    vi.stubGlobal('fetch', fetchMock);
    const result = await analyzeTerrainFeatures(CFG(30.6602, 104.0702));
    expect(result.features).toHaveLength(1);
    const road = result.features[0];
    expect(road.name).toBe('高速');
    expect(road.properties.source).toBe('osm');
    expect(typeof road.properties.azimuth).toBe('number');
    expect(road.fengshuiMeaning).toContain('虚水');
  });
});
