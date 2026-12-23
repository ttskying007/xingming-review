/**
 * 空间数据访问层测试（C 线）
 *
 * 无 Supabase 凭据环境下验证本地降级路径：
 * 双写保底、Haversine 附近查询、半径过滤与排序。
 */
import { describe, it, expect, beforeAll } from 'vitest';

// Node 环境注入 localStorage 存根
beforeAll(() => {
  const store = new Map<string, string>();
  (globalThis as any).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
    key: (i: number) => [...store.keys()][i] ?? null,
    get length() { return store.size; },
  };
});

describe('空间数据访问层（本地降级）', () => {
  it('无凭据时后端状态为 local', async () => {
    const { getSpatialBackendStatus } = await import('../../src/services/spatial_data_service');
    const status = await getSpatialBackendStatus(true);
    expect(status.backend).toBe('local');
    expect(status.connected).toBe(false);
  });

  it('保存快照后可按半径查询附近记录', async () => {
    const { saveAnalysisSnapshot, queryNearbyAnalyses } = await import('../../src/services/spatial_data_service');

    // 北京天安门附近两点 + 一个远点（上海）
    await saveAnalysisSnapshot({
      name: '近点A', latitude: 39.9042, longitude: 116.4074,
      locationType: 'yin_house', analysisType: 'yin_house',
      score: 85, resultData: {},
    });
    await saveAnalysisSnapshot({
      name: '近点B', latitude: 39.9500, longitude: 116.4500,
      locationType: 'yin_house', analysisType: 'yin_house',
      score: 72, resultData: {},
    });
    await saveAnalysisSnapshot({
      name: '远点上海', latitude: 31.2304, longitude: 121.4737,
      locationType: 'yin_house', analysisType: 'yin_house',
      score: 60, resultData: {},
    });

    const hits = await queryNearbyAnalyses(39.9042, 116.4074, 10);
    const names = hits.map(h => h.name);
    expect(names).toContain('近点A');
    expect(names).toContain('近点B');
    expect(names).not.toContain('远点上海');
    // 距离升序
    for (let i = 1; i < hits.length; i++) {
      expect(hits[i].distanceKm).toBeGreaterThanOrEqual(hits[i - 1].distanceKm);
    }
    // 本地来源标记
    expect(hits.every(h => h.source === 'local')).toBe(true);
  });

  it('半径过小时无命中', async () => {
    const { queryNearbyAnalyses } = await import('../../src/services/spatial_data_service');
    const hits = await queryNearbyAnalyses(45.0, 100.0, 1);
    expect(hits).toEqual([]);
  });
});

describe('寻龙点穴空间聚类（D16：无 DB 环境降级 DBSCAN）', () => {
  it('无凭据时降级本地 DBSCAN 并正确分簇', async () => {
    const { spatialClusterAnalysis } = await import('../../src/services/spatial_data_service');
    // 簇A：紧凑团状（4点，间距约200m）→ 聚气区
    // 簇B：狭长带状（5点，南北向每点约400m）→ 龙脉走廊
    // 噪声：远离两簇的孤点
    const clusterA = [
      { lat: 30.0000, lng: 114.0000, kind: 'peak' as const },
      { lat: 30.0018, lng: 114.0000, kind: 'peak' as const },
      { lat: 30.0000, lng: 114.0021, kind: 'peak' as const },
      { lat: 30.0018, lng: 114.0021, kind: 'water' as const },
    ];
    const clusterB = [
      { lat: 30.1000, lng: 114.1000, kind: 'peak' as const },
      { lat: 30.1036, lng: 114.1002, kind: 'peak' as const },
      { lat: 30.1072, lng: 114.1000, kind: 'peak' as const },
      { lat: 30.1108, lng: 114.1002, kind: 'peak' as const },
      { lat: 30.1144, lng: 114.1000, kind: 'peak' as const },
    ];
    const noise = [{ lat: 31.5, lng: 115.5, kind: 'peak' as const }];

    const clusters = await spatialClusterAnalysis([...clusterA, ...clusterB, ...noise], { epsKm: 0.6, minPts: 3 });

    expect(clusters.length).toBe(2);
    expect(clusters.every(c => c.source === 'local')).toBe(true);
    // 噪声点不入任何簇
    const totalMembers = clusters.reduce((s, c) => s + c.members.length, 0);
    expect(totalMembers).toBe(clusterA.length + clusterB.length);
    // 形态分类：紧凑簇=聚气区，带状簇=龙脉走廊
    const kinds = clusters.map(c => c.kind).sort();
    expect(kinds).toEqual(['dragon_corridor', 'qi_gather']);
    // 中心坐标落在成员包围盒内
    for (const c of clusters) {
      const lats = c.members.map(m => m.lat);
      const lngs = c.members.map(m => m.lng);
      expect(c.center.lat).toBeGreaterThanOrEqual(Math.min(...lats));
      expect(c.center.lat).toBeLessThanOrEqual(Math.max(...lats));
      expect(c.center.lng).toBeGreaterThanOrEqual(Math.min(...lngs));
      expect(c.center.lng).toBeLessThanOrEqual(Math.max(...lngs));
      expect(c.radiusKm).toBeGreaterThan(0);
    }
  });

  it('点数不足 minPts 时返回空', async () => {
    const { spatialClusterAnalysis } = await import('../../src/services/spatial_data_service');
    const clusters = await spatialClusterAnalysis(
      [{ lat: 30, lng: 114 }, { lat: 30.001, lng: 114.001 }],
      { epsKm: 0.6, minPts: 3 },
    );
    expect(clusters).toEqual([]);
  });

  it('全部为离散噪声点时返回空', async () => {
    const { spatialClusterAnalysis } = await import('../../src/services/spatial_data_service');
    const clusters = await spatialClusterAnalysis(
      [
        { lat: 30.0, lng: 114.0 },
        { lat: 30.5, lng: 114.5 },
        { lat: 31.0, lng: 115.0 },
        { lat: 31.5, lng: 115.5 },
      ],
      { epsKm: 0.6, minPts: 3 },
    );
    expect(clusters).toEqual([]);
  });
});
