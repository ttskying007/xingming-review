/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 通用多层缓存服务
 *
 * 架构：MemoryCache（会话级快速访问）→ PersistentCache（IndexedDB 跨会话）→ CacheManager（统一门面）
 * 所有读操作均包 try-catch，任何缓存层失败都静默降级为 cache miss，不会导致宿主流程中断。
 */

import logger from './logger';
// ═══════════════════════════════════════════
// 1. 内存缓存（会话级，快速访问）
// ═══════════════════════════════════════════

interface MemoryEntry {
  data: unknown;
  timestamp: number;
  ttl: number; // 毫秒
}

class MemoryCache {
  private cache = new Map<string, MemoryEntry>();
  private maxEntries = 100;

  get(key: string): unknown | null {
    try {
      const entry = this.cache.get(key);
      if (!entry) return null;
      if (Date.now() - entry.timestamp > entry.ttl) {
        this.cache.delete(key);
        return null;
      }
      return entry.data;
    } catch (err) {
      logger.warn("cache",'[MemoryCache] get 失败:', err);
      return null;
    }
  }

  set(key: string, data: unknown, ttlMs: number = 30 * 60 * 1000): void {
    try {
      // LRU 简易策略：超上限时淘汰最旧条目
      if (this.cache.size >= this.maxEntries && !this.cache.has(key)) {
        const oldestKey = this.cache.keys().next().value;
        if (oldestKey) this.cache.delete(oldestKey);
      }
      this.cache.set(key, { data, timestamp: Date.now(), ttl: ttlMs });
    } catch (err) {
      logger.warn("cache",'[MemoryCache] set 失败:', err);
    }
  }

  /** 按前缀或简单 glob 模式失效（支持 * 通配符） */
  invalidate(pattern: string): void {
    try {
      const regex = new RegExp('^' + pattern.replace(/[.*+?^${}()|[\]\\]/g, (m) => (m === '*' ? '.*' : '\\' + m)) + '$');
      for (const key of [...this.cache.keys()]) {
        if (regex.test(key)) {
          this.cache.delete(key);
        }
      }
    } catch (err) {
      logger.warn("cache",'[MemoryCache] invalidate 失败:', err);
    }
  }

  clear(): void {
    this.cache.clear();
  }

  get size(): number {
    return this.cache.size;
  }

  /** 全部 key 快照（缓存分类统计用） */
  get keys(): string[] {
    return [...this.cache.keys()];
  }

  /** 容量上限（缓存分类统计展示用） */
  get max(): number {
    return this.maxEntries;
  }
}

// ═══════════════════════════════════════════
// 2. IndexedDB 持久缓存（跨会话）
// ═══════════════════════════════════════════

const DB_NAME = 'xmsy_cache';
const STORE_NAME = 'computed_data';
const DB_VERSION = 1;

class PersistentCache {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<boolean> | null = null;

  // 发布前体检 B2.2：持久缓存条目上限（分析结果类，单条体积小），超限淘汰最旧
  /**
   * B3720：**条目上限必须按"每条多大"来定，不能拍一个 500**。
   *
   * 实测（`scripts/probe_b3720_cache_quota.mjs`，本机 Chromium）：
   *   - 一份完整报告缓存条目 = **11,750,097 字符**（`periodReading` 4.4M + `lifecycleReport` 3.5M 是大头）；
   *   - 写入后 `navigator.storage.estimate()` 用量 +4.1MB，浏览器配额 **1,229.7MB**；
   *   - 按 500 条计算 → **约 2,068MB**，是配额的 1.7 倍 → 约 300 条就会撞配额，
   *     而 `set()` 失败是**静默 catch**（用户只会觉得"缓存怎么老不生效"，且瓦片缓存也被挤掉）。
   *
   * 40 条 × 4.1MB ≈ **164MB**（占配额 ~13%），给瓦片缓存（200MB 配额）与其它 IDB 留足余量；
   * 超出后仍按"最旧 10% 优先"淘汰，命中率对真实使用（同一命主反复看）几乎无影响。
   */
  private static readonly MAX_ENTRIES = 40;

  /** 初始化 IndexedDB，返回是否可用 */
  private async init(): Promise<boolean> {
    if (this.db) return true;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise<boolean>((resolve) => {
      try {
        if (typeof indexedDB === 'undefined') {
          resolve(false);
          return;
        }
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        request.onsuccess = () => {
          this.db = request.result;
          resolve(true);
        };
        request.onerror = () => {
          logger.warn("cache",'[PersistentCache] IndexedDB open 失败:', request.error);
          resolve(false);
        };
      } catch (err) {
        logger.warn("cache",'[PersistentCache] IndexedDB 不可用:', err);
        resolve(false);
      }
    });
    return this.initPromise;
  }

  async get(key: string): Promise<unknown | null> {
    try {
      const available = await this.init();
      if (!available || !this.db) return null;

      return await new Promise<unknown | null>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.get(key);
          req.onsuccess = () => {
            try {
              const entry = req.result as { data: unknown; timestamp: number; ttl: number } | undefined;
              if (!entry) {
                resolve(null);
                return;
              }
              if (Date.now() - entry.timestamp > entry.ttl) {
                // 过期，异步清理
                this.delete(key).catch(() => {});
                resolve(null);
                return;
              }
              resolve(entry.data);
            } catch (err) {
              logger.warn("cache",'[PersistentCache] get 解析失败:', err);
              resolve(null);
            }
          };
          req.onerror = () => {
            logger.warn("cache",'[PersistentCache] get 请求失败:', req.error);
            resolve(null);
          };
        } catch (err) {
          logger.warn("cache",'[PersistentCache] get 异常:', err);
          resolve(null);
        }
      });
    } catch (err) {
      logger.warn("cache",'[PersistentCache] get 外层异常:', err);
      return null;
    }
  }

  async set(key: string, data: unknown, ttlDays: number = 7): Promise<void> {
    try {
      const available = await this.init();
      if (!available || !this.db) return;

      // 深克隆：通过 JSON 序列化剔除函数、Symbol 等不可克隆属性
      // 配额超限防护：写入前检查条目数，超限时清理最旧 10% 条目再重试
      try {
        const tx = this.db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const countReq = store.count();
        const count = await new Promise<number>((resolve) => {
          countReq.onsuccess = () => resolve(countReq.result);
          countReq.onerror = () => resolve(0);
        });
        if (count >= PersistentCache.MAX_ENTRIES) {
          logger.warn('cache', `[PersistentCache] 条目数 ${count} 已达上限 ${PersistentCache.MAX_ENTRIES}，清理最旧条目`);
          // 清理：移除最旧 10% 条目（按时间戳排序）
          const allReq = store.getAll();
          const all = await new Promise<Array<{ key: string; timestamp: number }>>((resolve) => {
            allReq.onsuccess = () => resolve(allReq.result || []);
            allReq.onerror = () => resolve([]);
          });
          const toRemove = all
            .sort((a, b) => (a as any).timestamp - (b as any).timestamp)
            .slice(0, Math.max(10, Math.ceil(PersistentCache.MAX_ENTRIES * 0.1)));
          for (const item of toRemove) {
            this.delete((item as any).key).catch(() => {});
          }
        }
      } catch { /* 配额检查失败仍尝试写入 */ }
      let cleanData: unknown;
      try {
        cleanData = JSON.parse(JSON.stringify(data));
      } catch {
        logger.warn("cache",'[PersistentCache] set 序列化失败，跳过缓存写入');
        return;
      }

      await new Promise<void>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          store.put(
            { data: cleanData, timestamp: Date.now(), ttl: ttlDays * 24 * 60 * 60 * 1000 },
            key,
          );
          tx.oncomplete = () => {
            resolve();
            // B2.2：条目超限时淘汰最旧（异步，不阻塞写入）
            this.enforceEntryLimit().catch(() => {});
          };
          tx.onerror = () => {
            logger.warn("cache",'[PersistentCache] set 事务失败:', tx.error);
            resolve();
          };
        } catch (err) {
          logger.warn("cache",'[PersistentCache] set 异常:', err);
          resolve();
        }
      });
    } catch (err) {
      logger.warn("cache",'[PersistentCache] set 外层异常:', err);
    }
  }

  /** B2.2：读取全部条目（key/写入时间），供超限淘汰使用 */
  private getAllWithTimestamp(): Promise<Array<{ key: string; timestamp: number }>> {
    return new Promise((resolve) => {
      try {
        const tx = this.db!.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const keysRequest = store.getAllKeys();
        keysRequest.onsuccess = () => {
          const keys = keysRequest.result as string[];
          const entries: Array<{ key: string; timestamp: number }> = [];
          let pending = keys.length;
          if (pending === 0) {
            resolve(entries);
            return;
          }
          for (const k of keys) {
            const req = store.get(k);
            req.onsuccess = () => {
              const entry = req.result as { timestamp?: number } | undefined;
              entries.push({ key: k as string, timestamp: entry?.timestamp ?? 0 });
              if (--pending === 0) resolve(entries);
            };
            req.onerror = () => { if (--pending === 0) resolve(entries); };
          }
        };
        keysRequest.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  /** B2.2：超限时按写入时间淘汰最旧条目，直至降至上限以内 */
  private async enforceEntryLimit(): Promise<void> {
    if (!this.db) return;
    const entries = await this.getAllWithTimestamp();
    const excess = entries.length - PersistentCache.MAX_ENTRIES;
    if (excess <= 0) return;
    entries.sort((a, b) => a.timestamp - b.timestamp); // 最旧在前
    for (let i = 0; i < excess; i++) {
      await this.delete(entries[i].key);
    }
    logger.info('cache', `[PersistentCache] 条目超限淘汰完成：移除 ${excess} 条`);
  }

  async invalidate(pattern: string): Promise<void> {
    try {
      const available = await this.init();
      if (!available || !this.db) return;

      await new Promise<void>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const keysRequest = store.getAllKeys();
          keysRequest.onsuccess = () => {
            try {
              const regex = new RegExp('^' + pattern.replace(/[.*+?^${}()|[\]\\]/g, (m) => (m === '*' ? '.*' : '\\' + m)) + '$');
              const keysToDelete = (keysRequest.result as string[]).filter((k) => regex.test(k));
              if (keysToDelete.length > 0) {
                const writeTx = this.db!.transaction(STORE_NAME, 'readwrite');
                const writeStore = writeTx.objectStore(STORE_NAME);
                for (const k of keysToDelete) {
                  writeStore.delete(k);
                }
                writeTx.oncomplete = () => resolve();
                writeTx.onerror = () => resolve();
              } else {
                resolve();
              }
            } catch (err) {
              logger.warn("cache",'[PersistentCache] invalidate 匹配失败:', err);
              resolve();
            }
          };
          keysRequest.onerror = () => resolve();
        } catch (err) {
          logger.warn("cache",'[PersistentCache] invalidate 异常:', err);
          resolve();
        }
      });
    } catch (err) {
      logger.warn("cache",'[PersistentCache] invalidate 外层异常:', err);
    }
  }

  private async delete(key: string): Promise<void> {
    try {
      if (!this.db) return;
      await new Promise<void>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).delete(key);
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch {
          resolve();
        }
      });
    } catch {
      // 静默
    }
  }

  async clear(): Promise<void> {
    try {
      const available = await this.init();
      if (!available || !this.db) return;

      await new Promise<void>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readwrite');
          tx.objectStore(STORE_NAME).clear();
          tx.oncomplete = () => resolve();
          tx.onerror = () => resolve();
        } catch (err) {
          logger.warn("cache",'[PersistentCache] clear 异常:', err);
          resolve();
        }
      });
    } catch (err) {
      logger.warn("cache",'[PersistentCache] clear 外层异常:', err);
    }
  }

  async getStats(): Promise<{ count: number; sizeEstimate: number }> {
    try {
      const available = await this.init();
      if (!available || !this.db) return { count: 0, sizeEstimate: 0 };

      return await new Promise<{ count: number; sizeEstimate: number }>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const countReq = store.count();
          countReq.onsuccess = () => {
            resolve({ count: countReq.result, sizeEstimate: 0 });
          };
          countReq.onerror = () => resolve({ count: 0, sizeEstimate: 0 });
        } catch {
          resolve({ count: 0, sizeEstimate: 0 });
        }
      });
    } catch (err) {
      logger.warn("cache",'[PersistentCache] getStats 异常:', err);
      return { count: 0, sizeEstimate: 0 };
    }
  }

  /** 需求⑥ Task 1.5：枚举全部 key（仅键，不读值；分类统计遍历轻量开销，不加载大 value） */
  async getAllKeysForOverview(): Promise<string[]> {
    try {
      const available = await this.init();
      if (!available || !this.db) return [];
      return await new Promise<string[]>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readonly');
          const req = tx.objectStore(STORE_NAME).getAllKeys();
          req.onsuccess = () => resolve((req.result as string[]) ?? []);
          req.onerror = () => resolve([]);
        } catch {
          resolve([]);
        }
      });
    } catch (err) {
      logger.warn("cache",'[PersistentCache] getAllKeysForOverview 异常:', err);
      return [];
    }
  }

  /** W2：单事务批量读取全部条目（key + 未过期 value），供分类大小估算一次性读出（替代逐 key 独立事务串行 get） */
  async getAllEntries(): Promise<Array<{ key: string; value: unknown }>> {
    try {
      const available = await this.init();
      if (!available || !this.db) return [];
      return await new Promise<Array<{ key: string; value: unknown }>>((resolve) => {
        try {
          const tx = this.db!.transaction(STORE_NAME, 'readonly');
          const store = tx.objectStore(STORE_NAME);
          const req = store.openCursor();
          const out: Array<{ key: string; value: unknown }> = [];
          req.onsuccess = () => {
            try {
              const cursor = req.result;
              if (!cursor) {
                resolve(out);
                return;
              }
              const entry = cursor.value as { data?: unknown; timestamp?: number; ttl?: number } | undefined;
              // 过期条目按 get 语义跳过（不触发写入，批量读保持只读单事务）
              if (entry && entry.data !== undefined && Date.now() - (entry.timestamp ?? 0) <= (entry.ttl ?? 0)) {
                out.push({ key: String(cursor.key), value: entry.data });
              }
              cursor.continue();
            } catch (err) {
              logger.warn('cache', '[PersistentCache] getAllEntries 解析失败:', err);
              resolve(out);
            }
          };
          req.onerror = () => {
            logger.warn('cache', '[PersistentCache] getAllEntries 请求失败:', req.error);
            resolve(out);
          };
        } catch (err) {
          logger.warn('cache', '[PersistentCache] getAllEntries 异常:', err);
          resolve([]);
        }
      });
    } catch (err) {
      logger.warn('cache', '[PersistentCache] getAllEntries 外层异常:', err);
      return [];
    }
  }
}

// ═══════════════════════════════════════════
// 3. 统一缓存管理器
// ═══════════════════════════════════════════

export interface CacheSetOptions {
  /** 内存缓存 TTL（毫秒），默认 30 分钟 */
  memoryTtl?: number;
  /** 持久缓存 TTL（天），默认 7 天 */
  persistentTtl?: number;
}

export interface CacheStats {
  memoryEntries: number;
  persistentEntries: number;
}

class CacheManager {
  private memory = new MemoryCache();
  private persistent = new PersistentCache();

  /** 读：先查内存，再查 IndexedDB（全部 try-catch，永不抛异常） */
  async get(key: string): Promise<unknown | null> {
    try {
      // L1: 内存
      const memResult = this.memory.get(key);
      if (memResult !== null) return memResult;
    } catch (err) {
      logger.warn("cache",'[CacheManager] 内存缓存查询失败:', err);
    }

    try {
      // L2: IndexedDB
      const dbResult = await this.persistent.get(key);
      if (dbResult !== null) {
        // 回填内存缓存
        this.memory.set(key, dbResult);
        return dbResult;
      }
    } catch (err) {
      logger.warn("cache",'[CacheManager] 持久缓存查询失败:', err);
    }

    return null;
  }

  /** 写：同时写内存和 IndexedDB */
  async set(key: string, data: unknown, options?: CacheSetOptions): Promise<void> {
    const memoryTtl = options?.memoryTtl ?? 30 * 60 * 1000;
    const persistentTtl = options?.persistentTtl ?? 7;

    try {
      this.memory.set(key, data, memoryTtl);
    } catch (err) {
      logger.warn("cache",'[CacheManager] 内存缓存写入失败:', err);
    }

    try {
      await this.persistent.set(key, data, persistentTtl);
    } catch (err) {
      logger.warn("cache",'[CacheManager] 持久缓存写入失败:', err);
    }
  }

  /** 失效：同时清除内存和 IndexedDB 中匹配 key */
  async invalidate(pattern: string): Promise<void> {
    try {
      this.memory.invalidate(pattern);
    } catch (err) {
      logger.warn("cache",'[CacheManager] 内存缓存失效失败:', err);
    }

    try {
      await this.persistent.invalidate(pattern);
    } catch (err) {
      logger.warn("cache",'[CacheManager] 持久缓存失效失败:', err);
    }
  }

  /** 清除所有缓存 */
  async clearAll(): Promise<void> {
    try {
      this.memory.clear();
    } catch (err) {
      logger.warn("cache",'[CacheManager] 内存缓存清除失败:', err);
    }

    try {
      await this.persistent.clear();
    } catch (err) {
      logger.warn("cache",'[CacheManager] 持久缓存清除失败:', err);
    }
  }

  /** 获取缓存统计 */
  async getStats(): Promise<CacheStats> {
    let persistentEntries = 0;
    try {
      const stats = await this.persistent.getStats();
      persistentEntries = stats.count;
    } catch (err) {
      logger.warn("cache",'[CacheManager] 获取统计失败:', err);
    }

    return {
      memoryEntries: this.memory.size,
      persistentEntries,
    };
  }

  /** 需求⑥ Task 1.5：缓存分类总览（内存+持久两层按业务类别归纳；地图数据含 DEM/fs_osm 统计） */
  async getCacheOverview(): Promise<CacheOverviewResult> {
    const memCategories = aggregateCacheStats(this.memory.keys);
    let persistentKeys: string[] = [];
    try {
      persistentKeys = await this.persistent.getAllKeysForOverview();
    } catch (err) {
      logger.warn("cache",'[CacheManager] 持久缓存分类统计失败:', err);
    }
    const persistentCategories = aggregateCacheStats(persistentKeys);
    // 需求⑥ Task 1.5 补充：分类大小估算（内存采样读取；持久层单事务批量读；失败静默保持 0）
    try {
      const [memSizes, persistentSizes] = await Promise.all([
        estimateCategorySizes(this.memory.keys, (k) => this.memory.get(k)),
        // W2：持久层改单事务批量读（一次 getAll），不再逐 key 独立 IDB 事务串行 await
        estimateCategorySizesBulk(persistentKeys, () => this.persistent.getAllEntries()),
      ]);
      for (const c of memCategories) c.sizeBytes = memSizes.get(c.id) ?? 0;
      for (const c of persistentCategories) c.sizeBytes = persistentSizes.get(c.id) ?? 0;
    } catch (err) {
      logger.warn("cache",'[CacheManager] 分类大小估算失败（sizeBytes 保持 0）:', err);
    }
    let mapData: CacheOverviewResult['mapData'] = {
      demEntries: null, fsOsmEntries: 0,
      ttlLabel: '30 天 / 24 小时',
      note: 'DEM 瓦片 IndexedDB（200MB 配额）+ 地理要素 localStorage fs_osm_*（24h）',
    };
    try {
      // B3002：改指 dem_cache_admin（零引擎依赖轻模块）——原动态 import dem_client
      // 会把 engine-fengshui 大 chunk（1.6MB）及其静态依赖闭包（passages-data/
      // engine-bazi/three-vendor 等 ~8.8MB）拉进设置抽屉链路，仅为读一个条数。
      const demMod = await import('../engine/fengshui/dem_cache_admin');
      const demStats = await demMod.getDemCacheAdminStats();
      mapData = { ...mapData, demEntries: demStats ? demStats.entries : null };
    } catch (err) { logger.warn("cache",'[CacheManager] DEM 瓦片统计失败:', err); }
    try {
      // B3002：同上，geospatial_fetch → dem_cache_admin（getGeoSpatialAdminStats）
      const geoMod = await import('../engine/fengshui/dem_cache_admin');
      mapData = { ...mapData, fsOsmEntries: geoMod.getGeoSpatialAdminStats().entries };
    } catch (err) { logger.warn("cache",'[CacheManager] 地理要素统计失败:', err); }
    let storageEstimate: CacheOverviewResult['storageEstimate'] = null;
    try {
      if (typeof navigator !== 'undefined' && navigator.storage && typeof navigator.storage.estimate === 'function') {
        const est = await navigator.storage.estimate();
        storageEstimate = { usage: est.usage ?? 0, quota: est.quota ?? 0 };
      }
    } catch { /* 静默 */ }
    return {
      memory: { total: this.memory.size, max: this.memory.max, ttlLabel: '30 分钟（会话级）', categories: memCategories },
      persistent: { total: persistentKeys.length, categories: persistentCategories },
      mapData,
      storageEstimate,
    };
  }
}

/** 全局缓存管理器单例 */
export const cacheManager = new CacheManager();

// ═══════════════════════════════════════════
// 4. 便捷缓存 key 生成器
// ═══════════════════════════════════════════

/**
 * 分析结果 schema 版本号：当 FullXMSYReport 新增关键字段/runner 时必须递增，
 * 使旧缓存自然失效，避免"引擎已交付但被旧缓存挡住"的数据断裂
 * v2: 新增 dadingResult（大定神数 runner）
 * v3: dadingResult 增加 shaozi/tieban/kinship/flow/calcSteps 字段，旧缓存报告缺字段导致面板报错
 * v4: 2026-08-28 三主系批算轴（bazi eventInference 接入聚合/紫微七政独立强度分层/主轴年窗化）
 *     报告结构变更——旧 v3 持久缓存（30 天 TTL）未随版本失效，导致前端拿到旧报告
 *     （主批算轴八字列降级/紫微七政退旧口径），用户侧表现为「前端无任何变化」
 * v5: 2026-08-28 密度修复 daa84db/566cd45/b7c421b（聚合器 40 年主轴窗+出生年夹逼、
 *     皇极 yearlyScores 主路径、紫微 FLOOR 0.60）——事件窗产出结构/数量变更，
 *     未升版则旧 v4 缓存继续呈现修复前稀疏窗口（婚恋域被挤出 top-12 等）
 * v6: 2026-08-30 三系审计批次 d740da6+（八字 A 线去七政贴牌、流年干支差一年、
 *     大运 startYear 立春前出生早 1 年修正）——批算轴数值变更，不升版则旧缓存
 *     继续呈现修正前大运/流年序列
 * v7: 2026-08-30 紫微安星 P0 修复（起紫微表借数法重写+火铃起始宫修正）——
 *     十四主星全盘位置变化，不升版则旧缓存继续呈现错误主星盘
 */
// v9→v10（2026-08-30）：五星陷宫表按《张果星宗·五星忌格》重写（宫克星+星克宫双向）
export const ANALYSIS_SCHEMA_VERSION = 'v13'; // v12→v13（2026-08-31 寻龙点穴优化批次85）：阴宅 details 增 osmBridges/osmTowers/osmRailways + veinStandard 契约 v2（sha.list/meta.coverage）+ shaDetected 现代地物煞类型，产出结构变化旧缓存全量作废

/**
 * 阴宅分析结果 schema 版本（算法升级时递增，使旧缓存自动失效）
 * v2: curtainSpread 类型变更（渐变数组/对象双形态）；新增 gorgeMorphs/sevenEssentials/waterMouthSands/starPeaks/chainLinks 特征字段；chainTraceDragon 返回结构变更（含 chainLinks）
 * v3: 2026-08-28 龙脉主干合并 168ab9c/3eb3236（mergeSameRidgeVeins 两阶段合并+链式追溯深度 5）——
 *     脉产出结构/数量变更，未升版则用户看到合并前碎片化脉（主脉过短/节点少）
 */
export const YIN_ANALYSIS_SCHEMA_VERSION = 'v7'; // v5→v6（2026-09-15 B2773）：山脊游走 maxStep 分辨率自适应；v6→v7：粗网格下行回弹容忍（bounceTol）——terrainSkeleton 产出语义变更，旧缓存回放修复前骨架卡（山脊 0 条）
/** 阳宅分析结果 schema 版本（算法升级时递增，使旧缓存自动失效） */
export const YANG_ANALYSIS_SCHEMA_VERSION = 'v1';

/** 气流模拟结果 schema 版本（模拟算法升级时递增，使旧缓存自动失效） */
export const QI_FLOW_SCHEMA_VERSION = 'v1';

/** 稳定 JSON 序列化（递归键排序）：同值不同键序 → 相同指纹（浏览器端纯 JS 实现，无 node 依赖） */
export function stableJsonStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(stableJsonStringify).join(',') + ']';
  const obj = value as Record<string, unknown>;
  return '{' + Object.keys(obj).sort().map((k) => JSON.stringify(k) + ':' + stableJsonStringify(obj[k])).join(',') + '}';
}

/**
 * 为阳宅分析结果生成缓存 key（坐向+楼层+宅运+主人信息+流派+外环境 + schema 版本）。
 * inputFingerprint 为全量入参兜底指纹（kinship/历史事件/房间/描述等其余影响结果的字段），
 * 由调用方用 stableJsonStringify(input) 生成，保证不同完整入参不互相命中。
 */
export function buildYangAnalysisCacheKey(params: {
  sitting: string;
  facing: string;
  floor?: number;
  moveInYear?: number;
  ownerBirthYear?: number;
  gender?: string;
  schools?: string[];
  environFeatures?: string[];
  inputFingerprint?: string;
}): string {
  const { sitting, facing, floor, moveInYear, ownerBirthYear, gender, schools, environFeatures, inputFingerprint } = params;
  return `yang:${YANG_ANALYSIS_SCHEMA_VERSION}:${sitting}:${facing}:${floor ?? '-'}:${moveInYear ?? '-'}:${ownerBirthYear ?? '-'}:${gender ?? '-'}:${(schools ?? []).join(',')}:${(environFeatures ?? []).join(',')}:${inputFingerprint ?? ''}`;
}

/** 为气流模拟结果生成缓存 key（户型全量指纹+坐向+schema 版本） */
export function buildQiFlowCacheKey(params: {
  floorPlan: unknown;
  sitting: string;
  facing: string;
}): string {
  const { floorPlan, sitting, facing } = params;
  return `qiflow:${QI_FLOW_SCHEMA_VERSION}:${sitting}:${facing}:${stableJsonStringify(floorPlan)}`;
}

/** 为阴宅分析结果生成缓存 key（坐标+半径+算法版本） */
export function buildYinAnalysisCacheKey(params: {
  lat: number;
  lng: number;
  radiusKm: number;
  gridSize?: string;
  algorithmVersion?: string;
}): string {
  const { lat, lng, radiusKm, gridSize, algorithmVersion } = params;
  // B3384：半径/坐标来源可能是 JSON 字符串（服务端 body、URL 恢复、持久化旧值），
  // 原实现直接 `radiusKm.toFixed` → TypeError 中断整次阴宅分析（实机已复现）。
  // 统一数值化：合法数值照用，非法值兜底（半径 10km / 坐标 0）并在 dev 告警，保持缓存键稳定。
  const num = (v: unknown, fallback: number): number => {
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isFinite(n)) {
      if (typeof console !== 'undefined') console.warn('[cache_service] 缓存键非数值参数已兜底：', typeof v, v);
      return fallback;
    }
    return n;
  };
  const la = num(lat, 0);
  const ln = num(lng, 0);
  const rk = num(radiusKm, 10);
  return `yin:${algorithmVersion ?? YIN_ANALYSIS_SCHEMA_VERSION}:${la.toFixed(4)}:${ln.toFixed(4)}:${rk.toFixed(1)}:${gridSize ?? 'standard'}`;
}

/** 为命理计算结果生成缓存 key（包含所有影响计算结果的参数） */
export function buildAnalysisCacheKey(params: {
  birthDate: string;
  birthTime: string;
  gender: string;
  lng: number;
  lat: number;
  siyuAlgorithm?: string;
  mansionSystem?: string;
  dayNightPrecision?: boolean;
  limitMode?: string;
  sourceEdition?: string;
  ziweiMode?: string;
}): string {
  const { birthDate, birthTime, gender, lng, lat, siyuAlgorithm, mansionSystem,
    dayNightPrecision, limitMode, sourceEdition, ziweiMode } = params;
  return `analysis:${ANALYSIS_SCHEMA_VERSION}:${birthDate}:${birthTime}:${gender}:${lng.toFixed(4)}:${lat.toFixed(4)}:${siyuAlgorithm ?? 'default'}:${mansionSystem ?? 'default'}:${dayNightPrecision ? 'dn1' : 'dn0'}:${limitMode ?? 'default'}:${sourceEdition ?? 'default'}:${ziweiMode ?? 'default'}`;
}

// ═══════════════════════════════════════════
// 5. 缓存分类归纳（需求⑥ Task 1.5：缓存数据归纳分类）
// ═══════════════════════════════════════════

/** 浏览器持久缓存业务分类 id（xmsy_cache/computed_data key 前缀映射；地图数据由 getCacheOverview().mapData 独立区块展示） */
export type CacheCategoryId = 'analysis' | 'base' | 'fengshui' | 'report' | 'audit' | 'other';

/** 分类定义：展示标签 / key 前缀（归类用）/ 持久层约定有效期 / 说明 */
export interface CacheCategoryDef {
  id: CacheCategoryId;
  label: string;
  /** 该分类的 key 前缀（classifyCacheKey 按此前缀归类；other 无前缀） */
  prefixes: string[];
  ttlLabel: string;
  note: string;
}

export const CACHE_CATEGORIES: CacheCategoryDef[] = [
  { id: 'analysis', label: '引擎推算结果（命理分析）', prefixes: ['analysis:'], ttlLabel: '7 天', note: 'analysis:{schemaVer}:12 参指纹' },
  { id: 'base', label: '基础命盘', prefixes: ['base:'], ttlLabel: '—', note: 'base:{ver}:...（预留前缀，暂无写入）' },
  { id: 'fengshui', label: '风水四模块（阴宅/阳宅/门店/居家）', prefixes: ['yin:', 'yang:', 'qiflow:'], ttlLabel: '30 天 / 7 天', note: 'yin:{ver}:坐标:半径 / yang:{ver}:坐向 / qiflow:{ver}:坐向:户型指纹' },
  { id: 'report', label: '报告', prefixes: ['report:'], ttlLabel: '—', note: 'report:{ver}:...（预留前缀，暂无写入）' },
  { id: 'audit', label: '审计相关', prefixes: ['audit:'], ttlLabel: '—', note: 'audit:{ver}:...（预留前缀，暂无写入）' },
  { id: 'other', label: '其他', prefixes: [], ttlLabel: '—', note: '未识别前缀条目' },
];

/** 分类计数结果（定义字段 + count + 估算大小） */
export interface CacheCategoryCount extends CacheCategoryDef {
  count: number;
  /** 估算大小（字节）：aggregateCacheStats 置 0，由 estimateCategorySizes 采样填充 */
  sizeBytes: number;
}

/** 按 key 前缀归类（纯函数：前缀映射表可配置，未知前缀 → other） */
export function classifyCacheKey(key: string): CacheCategoryId {
  for (const def of CACHE_CATEGORIES) {
    if (def.prefixes.some((p) => key.startsWith(p))) return def.id;
  }
  return 'other';
}

/** 值字节数近似：字符串按 UTF-8 编码字节，其余 JSON 序列化；TextEncoder 不可用时按 UTF-16 ×2 近似 */
function byteSizeOf(value: unknown): number {
  let s: string;
  try { s = typeof value === 'string' ? value : JSON.stringify(value); }
  catch { s = String(value); }
  if (typeof TextEncoder !== 'undefined') {
    try { return new TextEncoder().encode(s).length; } catch { /* 回退 */ }
  }
  return s.length * 2;
}

/**
 * 估算各分类缓存大小（不加载全部 value）：
 * - 类别 ≤100 条：逐条读取精确求和
 * - 类别 >100 条：取前 maxSamples 条（默认 5）读取，均值 × 条数估算
 */
export async function estimateCategorySizes(
  keys: string[],
  readValue: (key: string) => Promise<unknown | null> | unknown | null,
  maxSamples = 5,
): Promise<Map<CacheCategoryId, number>> {
  const byCategory = new Map<CacheCategoryId, string[]>();
  for (const k of keys) {
    const id = classifyCacheKey(k);
    const arr = byCategory.get(id);
    if (arr) arr.push(k);
    else byCategory.set(id, [k]);
  }
  const out = new Map<CacheCategoryId, number>();
  for (const [id, catKeys] of byCategory) {
    if (catKeys.length <= 100) {
      let total = 0;
      for (const k of catKeys) {
        const v = await readValue(k);
        if (v !== null && v !== undefined) total += byteSizeOf(v);
      }
      out.set(id, total);
    } else {
      let sampleBytes = 0;
      let sampled = 0;
      for (const k of catKeys.slice(0, maxSamples)) {
        const v = await readValue(k);
        if (v !== null && v !== undefined) { sampleBytes += byteSizeOf(v); sampled += 1; }
      }
      out.set(id, sampled > 0 ? Math.round((sampleBytes / sampled) * catKeys.length) : 0);
    }
  }
  return out;
}

/**
 * 批量版分类大小估算（持久层用）：readAll 单次调用（单事务 getAll/cursor 遍历）返回全部 key→value，
 * 内存中按 classifyCacheKey 归类求字节和——读取操作数不随条数线性增长。
 * 缺失 value（过期/未命中）的 key 不计入，语义与逐条 get 一致；返回仅含出现 key 的分类。
 */
export async function estimateCategorySizesBulk(
  keys: string[],
  readAll: () => Promise<Array<{ key: string; value: unknown }>>,
): Promise<Map<CacheCategoryId, number>> {
  const values = await readAll(); // 恰 1 次批量读（单事务）
  const byKey = new Map(values.map(v => [v.key, v.value]));
  const totals = new Map<CacheCategoryId, number>();
  for (const k of keys) {
    const v = byKey.get(k);
    if (v === null || v === undefined) continue;
    const id = classifyCacheKey(k);
    totals.set(id, (totals.get(id) ?? 0) + byteSizeOf(v));
  }
  return totals;
}

/** 对 key 集合做分类计数（纯函数；固定分类顺序，count 可为 0；sizeBytes 由 estimateCategorySizes 填充） */
export function aggregateCacheStats(keys: string[]): CacheCategoryCount[] {
  const counts = new Map<CacheCategoryId, number>();
  for (const k of keys) {
    const id = classifyCacheKey(k);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  return CACHE_CATEGORIES.map((def) => ({ ...def, count: counts.get(def.id) ?? 0, sizeBytes: 0 }));
}

/** 浏览器缓存分类总览（cacheManager.getCacheOverview 返回结构） */
export interface CacheOverviewResult {
  memory: { total: number; max: number; ttlLabel: string; categories: CacheCategoryCount[] };
  persistent: { total: number; categories: CacheCategoryCount[] };
  mapData: { demEntries: number | null; fsOsmEntries: number; ttlLabel: string; note: string };
  storageEstimate: { usage: number; quota: number } | null;
}

