import { describe, it, expect, vi, beforeEach } from 'vitest';

// B2.2：mock 两个清理依赖，隔离真实 IndexedDB/localStorage
// B3002 修正：clear_cache 改指 dem_cache_admin（零引擎依赖轻模块），
// 不再直接引 dem_client/geospatial_fetch（B3002 缓存管理面拆分）。
vi.mock('../../src/engine/fengshui/dem_cache_admin', () => ({
  clearGeoSpatialAdminCache: vi.fn(),
  clearDemCacheAdmin: vi.fn(),
}));
vi.mock('../../src/utils/cache_service', () => ({
  cacheManager: { clearAll: vi.fn() },
}));

import { clearLocalCache } from '../../src/utils/clear_cache';
import { clearGeoSpatialAdminCache, clearDemCacheAdmin } from '../../src/engine/fengshui/dem_cache_admin';
import { cacheManager } from '../../src/utils/cache_service';

const mockClearGeoSpatial = clearGeoSpatialAdminCache as unknown as ReturnType<typeof vi.fn>;
const mockClearDem = clearDemCacheAdmin as unknown as ReturnType<typeof vi.fn>;
const mockClearAll = cacheManager.clearAll as unknown as ReturnType<typeof vi.fn>;

describe('清除本地缓存（B2.2 / B3002 适配）', () => {
  beforeEach(() => {
    mockClearGeoSpatial.mockClear();
    mockClearDem.mockClear();
    mockClearAll.mockClear();
  });

  it('全部成功：清除 3 项缓存并返回明细', async () => {
    const result = await clearLocalCache();
    expect(result.failed).toEqual([]);
    expect(result.cleared.length).toBe(3);
    expect(result.cleared.join('|')).toContain('fs_osm');
    expect(result.cleared.join('|')).toContain('fengshui-dem-cache');
    expect(result.cleared.join('|')).toContain('xmsy_cache');
    expect(mockClearGeoSpatial).toHaveBeenCalledTimes(1);
    expect(mockClearDem).toHaveBeenCalledTimes(1);
    expect(mockClearAll).toHaveBeenCalledTimes(1);
  });

  it('单项失败不影响其余项：DEM 清除失败时 failed 含该项', async () => {
    mockClearDem.mockRejectedValueOnce(new Error('IndexedDB 不可用'));
    const result = await clearLocalCache();
    expect(result.failed).toContain('DEM 地形瓦片');
    expect(result.cleared.join('|')).toContain('fs_osm');
    expect(result.cleared.join('|')).toContain('xmsy_cache');
    expect(mockClearGeoSpatial).toHaveBeenCalledTimes(1);
    expect(mockClearAll).toHaveBeenCalledTimes(1);
  });
});
