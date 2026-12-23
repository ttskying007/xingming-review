/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 发布前体检 B2.2：清除本地缓存工具（设置面板「清除本地缓存」入口）
 *
 * 仅清除缓存类数据（地理要素 / DEM 瓦片 / 分析结果），保留用户数据类 key：
 * - 户型方案、保存的命盘、手工煞、阴宅覆盖、luopan_size、admin_token（见 docs/缓存清单.md）
 * 所有清理均 try-catch，单项失败不影响其余项。
 */

// B3002：清缓存改指 dem_cache_admin（零引擎依赖轻模块）——原静态引 dem_client/
// geospatial_fetch 会把 engine-fengshui 大 chunk 及其依赖闭包（~8.8MB）拉进设置抽屉
// 链路；引擎侧内存层由引擎模块启动时注册的钩子清理（见 dem_cache_admin 顶部说明），
// 语义等价：持久层全清 + 已加载引擎的内存层同步清。
import { clearGeoSpatialAdminCache, clearDemCacheAdmin } from '../engine/fengshui/dem_cache_admin';
import { cacheManager } from './cache_service';

export interface ClearCacheResult {
  cleared: string[];
  failed: string[];
}

/** 清除全部可再生成的缓存数据 */
export async function clearLocalCache(): Promise<ClearCacheResult> {
  const cleared: string[] = [];
  const failed: string[] = [];

  try {
    clearGeoSpatialAdminCache();
    cleared.push('地理要素缓存（localStorage fs_osm_*）');
  } catch {
    failed.push('地理要素缓存');
  }

  try {
    await clearDemCacheAdmin();
    cleared.push('DEM 地形瓦片（IndexedDB fengshui-dem-cache）');
  } catch {
    failed.push('DEM 地形瓦片');
  }

  try {
    await cacheManager.clearAll();
    cleared.push('分析结果缓存（IndexedDB xmsy_cache）');
  } catch {
    failed.push('分析结果缓存');
  }

  return { cleared, failed };
}
