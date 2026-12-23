/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * DEM / 地理要素缓存管理面（B3002 拆出）——供缓存总览（cache_service.getCacheOverview）
 * 与「清除本地缓存」（clear_cache.ts）使用的轻量模块。
 *
 * 由来（性能 goal 第三批 B3002）：cache_service/clear_cache 此前直接（动态/静态）引用
 * engine/fengshui/dem_client 与 geospatial_fetch——这两个模块被 /fengshui/ 通配规则归入
 * engine-fengshui 大 chunk（1.6MB），其静态依赖闭包含 fengshui-passages-data(3.65MB)/
 * engine-bazi(2.86MB)/three-vendor(572KB)/tieban-clauses(1.4MB) 等，实测打开设置抽屉
 * 需下载 11.9MB/21 chunks，其中 ~8.8MB 引擎链仅服务于「读条数/清缓存」两个管理动作。
 *
 * 本模块自含管理面（与 dem_client/geospatial_fetch 平行实现，零引擎依赖）：
 * - IndexedDB fengshui-dem-cache / dem-grids 的 count 与 clear（dem_cache_admin 自持常量，
 *   与 dem_client 保持一致由锁测试钉住）
 * - localStorage fs_osm_* 的计数与清理（前缀常量与 geospatial_fetch 一致）
 * - 内存层清理：引擎模块（dem_client/geospatial_fetch）若已加载，经
 *   registerMemoryClearHook 注册的钩子清其内存缓存；未加载则内存缓存本就为空（no-op）。
 *
 * 诚实边界：本模块只做统计/清理，不承担数据读写；DEM 读写链路仍在 dem_client。
 */

// ─── 常量（与 dem_client.ts / geospatial_fetch.ts 保持一致；锁测试钉住源码文本） ───

/** DEM IndexedDB 库名（同步锚：src/engine/fengshui/dem_client.ts DB_NAME） */
const DB_NAME = 'fengshui-dem-cache';
/** DEM IndexedDB schema 版本（同步锚：dem_client.ts DEM_DB_VERSION，当前 2） */
const DB_VERSION = 2;
/** DEM IndexedDB store 名（同步锚：dem_client.ts DB_STORE） */
const DB_STORE = 'dem-grids';
/** 地理要素 localStorage 前缀（同步锚：geospatial_fetch.ts LS_PREFIX） */
const LS_PREFIX = 'fs_osm_';

// ─── 内存清理钩子（引擎模块加载时注册；管理面调用时逐个执行） ───

type MemoryClearHook = () => void;
const memoryClearHooks: MemoryClearHook[] = [];

/**
 * 注册内存缓存清理钩子（由 dem_client / geospatial_fetch 模块初始化时调用）。
 * 引擎模块未加载时管理面清缓存只清持久层——此时内存缓存本就为空，语义等价。
 */
export function registerMemoryClearHook(hook: MemoryClearHook): void {
  memoryClearHooks.push(hook);
}

function runMemoryClearHooks(): void {
  for (const hook of memoryClearHooks) {
    try { hook(); } catch { /* 钩子失败不阻断清理链 */ }
  }
}

// ─── DEM IndexedDB 管理面（与 dem_client.DEMCache 平行的只读 count / clear） ───

function openDemAdminDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    // 非浏览器环境（Node/SSR）直接不可用
    if (typeof indexedDB === 'undefined') { resolve(null); return; }
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      // 与 dem_client 同策略：打开失败（隐私模式/配额异常）resolve null 降级，不 reject
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch { resolve(null); }
  });
}

/** DEM 瓦片条数统计（只读 count，不读瓦片数据；IndexedDB 不可用返回 null） */
export async function getDemCacheAdminStats(): Promise<{ entries: number; ttlDays: number; quotaMB: number } | null> {
  const db = await openDemAdminDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).count();
      req.onsuccess = () => {
        db.close();
        resolve({ entries: req.result, ttlDays: 30, quotaMB: 200 });
      };
      req.onerror = () => { db.close(); resolve(null); };
    } catch {
      try { db.close(); } catch { /* 静默 */ }
      resolve(null);
    }
  });
}

/** 清空 DEM 瓦片库（IndexedDB fengshui-dem-cache 全 store clear；含内存层钩子） */
export async function clearDemCacheAdmin(): Promise<void> {
  runMemoryClearHooks();
  const db = await openDemAdminDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch { resolve(); }
  });
  db.close();
}

// ─── 地理要素 localStorage 管理面（与 geospatial_fetch 平行的计数 / 清理） ───

/** 地理要素 localStorage 缓存条数统计（fs_osm_* 前缀；localStorage 不可用返回 0） */
export function getGeoSpatialAdminStats(): { entries: number; ttlHours: number } {
  if (typeof localStorage === 'undefined') return { entries: 0, ttlHours: 24 };
  let n = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) n++;
    }
  } catch { /* 静默 */ }
  return { entries: n, ttlHours: 24 };
}

/** 清空地理要素 localStorage 缓存（fs_osm_* 前缀全删；含内存层钩子） */
export function clearGeoSpatialAdminCache(): void {
  runMemoryClearHooks();
  try {
    if (typeof localStorage === 'undefined') return;
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && k.startsWith(LS_PREFIX)) localStorage.removeItem(k);
    }
  } catch { /* 静默 */ }
}
