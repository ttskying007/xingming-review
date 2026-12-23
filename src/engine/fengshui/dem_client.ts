/**
 * DEM 数据客户端 — 获取地形高程数据
 *
 * 首选 Open-Meteo（更稳定、无 CORS 问题、无需 API Key）
 * 备选 OpenTopoData SRTM 30m（30m 分辨率）
 * + IndexedDB 持久缓存 + 分批请求 + 进度回调
 * 所有真实数据源失败时返回显式标记为 synthetic 的合成 DEM，不再悄然降级。
 */

import { selfBase, selfUrl } from '../../utils/self_url.ts';
import type { DEMGrid, DEMMetadata, DEMQualityInfo, DEMQualityLevel, DEMSourceName } from './yin/terrain';
import logger from '../../utils/logger';
import { viteEnvValue } from '../../utils/vite_env'; // B3758：服务端 bundle 里没有 import.meta.env
import { resolveStructureHeight } from './height_fusion.ts'; // B3289：高度多源解析
// 发布架构：服务端为唯一出站出口，客户端零直连。Open-Meteo / Terrarium 等第三方数据源
// 默认经服务端代理（/api/dem/elevation、/api/tiles/terrarium）出站，仅构建期显式关闭代理时直连。
import { TILE_PROXY_ENABLED, TERRARIUM_TILE_PREFIX_DIRECT, resolveTerrariumPrefix } from '../../utils/tile_fallback';

/** OpenTopoData 返回的大程数据格式 */
interface OpenTopoDataResponse {
  results: Array<{ elevation: number | null; location: { lat: number; lng: number } }>;
  status: string;
}

/** Open-Meteo 返回的高程数据格式 */
interface OpenMeteoElevationResponse {
  elevation: number[];
}

/** DEM 数据源选项（供 fetchTerrainData 使用） */
export type DEMSourcePreference = 'auto' | 'highres' | 'standard' | 'synthetic';

/** DEM 网格精度选项 */
export type DEMGridSize = 'standard' | 'hd';

/**
 * B5639 —— highres 的取数预算（纯函数，便于测试）。
 *
 * 服务端 `/api/dem/copernicus` 冷启动可达 40–90s（服务端注释实录 43.6s），
 * 客户端原来一律 8s ⇒ 冷缓存时 GLO-30 永远被判超时、"选 GLO-30 也用 Terrarium"。
 * 默认 45s；环境变量 `DEM_HIGHRES_TIMEOUT_MS` 可调，超出 30–120s 范围按默认（防误配）。
 */
export function highresTimeoutMs(envValue?: string | null): number {
  const n = Number(envValue ?? '') || 45_000;
  return Number.isFinite(n) && n >= 30_000 && n <= 120_000 ? n : 45_000;
}

/** fetchTerrainData 扩展参数 */
export interface FetchTerrainOptions {
  resolution?: number;
  source?: DEMSourcePreference;
  gridSize?: DEMGridSize;
  onProgress?: (percent: number, message: string) => void;
  /**
   * 双源融合（dragon-vein-overhaul 阶段一决策①）：首胜源返回后额外等待 ≤5s 收集第二源，
   * 两源可得时按精度反方差权重逐像素融合（如 copernicus-gl30 86% : terrarium 14%）。
   * 默认关闭保持 early-exit 性能；阴宅寻龙主路径开启。
   */
  fuse?: boolean;
  /**
   * 自定义 OpenTopoData 兼容数据集名（ALOS 类源真实注入点）：替换整条源链（独占模式，
   * 自定义源失败无兜底直达合成降级）。实测结论：官方 api.opentopodata.org 无 ALOS 系数据集
   * （2025-02 验证：可用仅 mapzen/aster30m/etopo1/srtm30m/srtm90m/ned10m）；
   * 若自建含 ALOS 的兼容实例或代理，传数据集名即插即用。
   */
  opentopodataDataset?: string;
}

/** OpenStreetMap 水体要素 */
export interface OSMWaterBody {
  name: string;
  type: 'river' | 'lake' | 'stream' | 'reservoir' | 'canal';
  distance: number; // 距离中心点米数
  coordinates: [number, number][];
  /**
   * B4343 —— **OSM 标注的真实河宽（米）**（`width` / `river:width` 标签）。
   *
   * 用户："水系在卫星图上……不准确"。此前缎带宽度是按"类型 + 距离"编出来的，
   * 与真实河道宽度无关；OSM 里不少河流带 `width=30`（或 `width=30 m`、`river:width`），
   * 有就直接用，没有才回退到按类型的示意宽度。
   */
  widthM?: number;
}

/**
 * B4343：解析 OSM 的宽度写法（`30` / `30m` / `30 m` / `0.03km` / `100 feet`）。
 * 解析不出或超出合理范围（<1m / >5000m）⇒ 返回 undefined（**不静默兜一个数字**）。
 */
export function parseOsmWidthMeters(raw: unknown): number | undefined {
  if (typeof raw !== 'string') return undefined;
  const s = raw.trim().toLowerCase();
  // B4343b：**负号必须显式拒绝**——正则从 "-5" 里也能抓到 "5"（首版就漏了这条，被锁抓到）
  if (s.startsWith('-') || s.startsWith('−')) return undefined;
  const m = /([0-9]+(?:[.,][0-9]+)?)\s*(km|m|ft|feet|')?/.exec(s);
  if (!m) return undefined;
  const n = Number(m[1].replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const unit = m[2] ?? 'm';
  const meters = unit === 'km' ? n * 1000 : (unit === 'ft' || unit === 'feet' || unit === "'") ? n * 0.3048 : n;
  return meters >= 1 && meters <= 5000 ? Math.round(meters * 10) / 10 : undefined;
}

/** OpenStreetMap 道路要素 */
export interface OSMRoad {
  name: string;
  type: 'motorway' | 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'residential' | 'service' | 'track' | 'other';
  distance: number;
  coordinates: [number, number][];
  /** B2555：OSM highway 原值（B1028 与 3D buildRoads 虚线山路分支靠它分流 isTrail） */
  highway?: string;
  /** B2555：山路/步道标记（track/path/footway/steps/bridleway/cycleway）——
   *  历史上 dem_client 链漏设此字段，致 3D 引擎 trailRoads 分支恒空死代码（山路被按机动车道宽带渲染） */
  isTrail?: boolean;
  /**
   * B5656：OSM `tunnel` 标签（隧道/下穿）——**不是地面路煞**。
   * 历史缺口：`RoadFeature` 早有这三个字段，但 `OSMRoad`（阴宅主链用的就是它）没有，
   * 映射时也没写 ⇒ 下游 `scoreRoadSha` 把隧道当普通道路判反弓（关林实测：同一段隧道既判环抱又判反弓）。
   */
  tunnel?: boolean;
  /** B5656：OSM `bridge` 标签（桥/高架）——高架仍按地面路保守处理，仅作诊断 */
  bridge?: boolean;
  /** B5656：OSM `layer` 标签（层级；不直接当判据） */
  layer?: number;
}

/** OpenStreetMap 桥体要素（道路桥/铁路桥，寻龙点穴优化 3.1 桥煞源） */
export interface OSMBridge {
  name: string;
  /** road=公路桥 rail=铁路桥 */
  bridgeType: 'road' | 'rail';
  /** 公路等级（highway 原值，路分级乘数用；铁路桥无） */
  roadClass?: string;
  distance: number;
  coordinates: [number, number][];
}

/** OpenStreetMap 竖立构筑物（塔类，尖射/逼压/电磁/风煞源） */
export interface OSTower {
  name: string;
  towerType: 'pylon' | 'wind_generator' | 'tower' | 'mast' | 'chimney' | 'water_tower' | 'communications_tower';
  position: [number, number];
  distance: number;
  /** B3289：高度（多源解析：height/generator:height/别名/类型基准估值） */
  height?: number | null;
  /** B3289：高度来源（诚实分级，推算与估值不得与实测同读） */
  heightSource?: 'osm_height' | 'osm_generator_height' | 'osm_levels_estimate' | 'type_baseline_estimate' | 'unknown';
}

/** OpenStreetMap 铁路要素（重罚路，寻龙点穴优化 3.1） */
export interface OSMRailway {
  name: string;
  railType: string;
  distance: number;
  coordinates: [number, number][];
}

/** B3286：建筑要素（阴宅人工地物——高建筑逼压/尖射判定源） */
export interface OSMBuilding {
  name: string;
  /** 高度（米；优先 height 标签，缺省由 building:levels × 3m 推算，再缺省 null） */
  height: number | null;
  /** OSM building 标签原值（residential/commercial/industrial/...），供光煞/味煞类比 */
  buildingType?: string;
  /** B3289：高度来源（实测/推算/估值诚实分级） */
  heightSource?: 'osm_height' | 'osm_generator_height' | 'osm_levels_estimate' | 'type_baseline_estimate' | 'unknown';
  distance: number;
  /** 建筑中心 [lat, lng] */
  center: [number, number];
}

/** 桥/塔/铁路/建筑合并查询结果（单次 Overpass 请求） */
export interface OSMBridgeTowerResult {
  bridges: OSMBridge[];
  towers: OSTower[];
  railways: OSMRailway[];
  /** B3286：高建筑（此前阴宅完全不取建筑数据 → 高建筑逼压/尖射从未参与） */
  buildings?: OSMBuilding[];
  /**
   * B4237 — **本条结果来自"不含建筑子查询"的降级重试**（`buildings` 因而是空数组）。
   *
   * 现场：密集城区的合并查询里 `way["building"]["height"]` 极重，一旦整条查询失败，
   * 桥/塔/铁路/建筑**四项同时变 0**（实测 `roads 984` 而 `bridges null → 桥塔 0/建筑 0`）。
   * 现在失败时会用"去掉建筑子查询"的轻量 ql 重试一次 ⇒ **桥/塔/铁路仍能拿到**，
   * 只有建筑缺失，并在报告里如实标成 `建筑`（而不是把整组说成"全挂"，B4211 口径）。
   */
  buildingsSkipped?: boolean;
}

// ═══════════════════════════════════════════
// IndexedDB 持久缓存（浏览器端）
// ═══════════════════════════════════════════

const DB_NAME = 'fengshui-dem-cache';
/** IndexedDB schema 版本（B418 钉字面量：b418_version_pins.test.ts 断言防静默回退） */
/** IndexedDB schema 版本（B418 钉字面量：b418_version_pins.test.ts 断言防静默回退） */
export const DEM_DB_VERSION = 2;
const DB_STORE = 'dem-grids';
// v2：2026-08 DEM 精度升级（放开瓦片钳制 + 新增 Copernicus GLO-30 源），
// 旧版本缓存的低精度网格（135m 级）30 天内不得复用，升级时整体作废重建
const DB_VERSION = DEM_DB_VERSION;
const CACHE_TTL = 30 * 24 * 60 * 60 * 1000; // 30 天（增强持久缓存，避免阴宅数据重复拉取）

/** IndexedDB 缓存类 */
class DEMCache {
  private db: IDBDatabase | null = null;
  private initPromise: Promise<void> | null = null;

  // 发布前体检 B2.2：瓦片库容量上限（200MB），超限时按写入时间淘汰最旧瓦片
  private static readonly MAX_CACHE_BYTES = 200 * 1024 * 1024;
  /** 淘汰目标：降至配额的 80%，避免频繁触发全量扫描 */
  private static readonly EVICT_TARGET_BYTES = DEMCache.MAX_CACHE_BYTES * 0.8;
  /** 已用字节估算（内存计数，enforceQuota 时全量校准；删除不扣减，偏差只会让检测提前、更安全） */
  private totalBytes = 0;

  private async init(): Promise<void> {
    if (this.db) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = new Promise<void>((resolve, reject) => {
      // 非浏览器环境（Node/SSR）直接跳过
      if (typeof indexedDB === 'undefined') {
        resolve();
        return;
      }
      try {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          // 升级时旧 store 整体作废重建（DB_VERSION 2：缓存键格式变更 + 旧网格精度不足）
          if (db.objectStoreNames.contains(DB_STORE)) {
            db.deleteObjectStore(DB_STORE);
          }
          db.createObjectStore(DB_STORE);
        };
        request.onsuccess = () => {
          this.db = request.result;
          resolve();
        };
        // IndexedDB 打开失败（隐私模式/存储禁用/配额异常）视为不可用，
        // resolve 降级而非 reject：避免穿透 demCache.get → fetchTerrainData 缓存读取
        //（位于数据源降级链之前），导致整个地形拉取失败而不是走真实数据源。
        request.onerror = () => resolve();
      } catch {
        // IndexedDB 不可用时静默降级
        resolve();
      }
    });
    return this.initPromise;
  }

  /** 瓦片估算字节：Float32Array 元素数 × 4 字节（B417/R1①修复后 IndexedDB 直存类型化数组，
   *  structured clone 按元素原样序列化，估算×1.25 覆盖记录头/键名/元数据开销；
   *  旧实现存普通数组每元素约 8B+，记账低估一倍致 200MB 配额真实占用可翻倍） */
  private estimateBytes(data: DEMGrid): number {
    return Math.ceil((data.width || 0) * (data.height || 0) * 4 * 1.25);
  }

  /** B2.2：读取全部瓦片（key/写入时间/估算字节），供配额淘汰使用 */
  private getAllEntries(): Promise<Array<{ key: string; timestamp: number; bytes: number }>> {
    return new Promise((resolve) => {
      try {
        const tx = this.db!.transaction(DB_STORE, 'readonly');
        const store = tx.objectStore(DB_STORE);
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const keys = keysReq.result as string[];
          const entries: Array<{ key: string; timestamp: number; bytes: number }> = [];
          let pending = keys.length;
          if (pending === 0) {
            resolve(entries);
            return;
          }
          for (const k of keys) {
            const req = store.get(k);
            req.onsuccess = () => {
              const entry = req.result as { data?: { width?: number; height?: number }; timestamp?: number } | undefined;
              entries.push({
                key: k as string,
                timestamp: entry?.timestamp ?? 0,
                bytes: entry?.data ? (entry.data.width || 0) * (entry.data.height || 0) * 4 : 0,
              });
              if (--pending === 0) resolve(entries);
            };
            req.onerror = () => { if (--pending === 0) resolve(entries); };
          }
        };
        keysReq.onerror = () => resolve([]);
      } catch {
        resolve([]);
      }
    });
  }

  /** B2.2：超限时全量校准并按写入时间淘汰最旧瓦片，直至降至 80% 配额 */
  private async enforceQuota(): Promise<void> {
    if (this.totalBytes <= DEMCache.MAX_CACHE_BYTES || !this.db) return;
    const entries = await this.getAllEntries();
    if (entries.length === 0) {
      this.totalBytes = 0;
      return;
    }
    // 全量校准真实用量（删除/外部清理造成的计数偏差在此修正）
    this.totalBytes = entries.reduce((s, e) => s + e.bytes, 0);
    entries.sort((a, b) => a.timestamp - b.timestamp); // 最旧在前
    let evicted = 0;
    for (const e of entries) {
      if (this.totalBytes <= DEMCache.EVICT_TARGET_BYTES) break;
      await this.delete(e.key);
      this.totalBytes = Math.max(0, this.totalBytes - e.bytes);
      evicted++;
    }
    if (evicted > 0) {
      logger.info('dem', `[DEMCache] 配额淘汰完成：移除 ${evicted} 个瓦片，剩余约 ${(this.totalBytes / 1024 / 1024).toFixed(1)}MB`);
    }
  }

  async get(key: string): Promise<DEMGrid | null> {
    await this.init();
    if (!this.db) return null;

    return new Promise<DEMGrid | null>((resolve) => {
      try {
        const tx = this.db!.transaction(DB_STORE, 'readonly');
        const store = tx.objectStore(DB_STORE);
        const req = store.get(key);
        req.onsuccess = () => {
          const entry = req.result as { data: DEMGrid; timestamp: number } | undefined;
          if (!entry) {
            resolve(null);
            return;
          }
          if (Date.now() - entry.timestamp > CACHE_TTL) {
            // 过期，异步清理
            this.delete(key).catch(() => {});
            resolve(null);
            return;
          }
          // 重建 Float32Array（IndexedDB 存储时会转为普通数组）
          const grid = entry.data;
          if (!(grid.data instanceof Float32Array)) {
            grid.data = new Float32Array(grid.data as unknown as number[]);
          }
          resolve(grid);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  async set(key: string, data: DEMGrid): Promise<void> {
    await this.init();
    if (!this.db) return;

    // B2.2：写入即累计估算字节，超限在事务完成后异步淘汰
    this.totalBytes += this.estimateBytes(data);

    return new Promise<void>((resolve) => {
      try {
        const tx = this.db!.transaction(DB_STORE, 'readwrite');
        const store = tx.objectStore(DB_STORE);
        // B417/R1①：直存 Float32Array（structured clone 原生支持类型化数组，读端已兼容两种形态）；
        // 旧实现 Array.from 转普通数组使真实占用约 2 倍于记账（每元素双精度 8B）
        const serializable = {
          width: data.width,
          height: data.height,
          data: data.data instanceof Float32Array ? data.data : new Float32Array(data.data),
          bbox: data.bbox,
          resolution: data.resolution,
          metadata: data.metadata,
        };
        store.put({ data: serializable, timestamp: Date.now() }, key);
        tx.oncomplete = () => {
          resolve();
          // B2.2：容量超限时淘汰最旧瓦片（低频操作，不阻塞写入）
          this.enforceQuota().catch(() => {});
        };
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async delete(key: string): Promise<void> {
    await this.init();
    if (!this.db) return;

    return new Promise<void>((resolve) => {
      try {
        const tx = this.db!.transaction(DB_STORE, 'readwrite');
        const store = tx.objectStore(DB_STORE);
        store.delete(key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  async clear(): Promise<void> {
    await this.init();
    if (!this.db) return;

    return new Promise<void>((resolve) => {
      try {
        const tx = this.db!.transaction(DB_STORE, 'readwrite');
        const store = tx.objectStore(DB_STORE);
        store.clear();
        tx.oncomplete = () => {
          this.totalBytes = 0; // B2.2：清库后计数归零
          resolve();
        };
        tx.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  /** 需求⑥ Task 1.5：瓦片条数轻量统计（只读 count，不读取瓦片数据） */
  getStats(): Promise<{ entries: number } | null> {
    return new Promise((resolve) => {
      this.init().then(() => {
        if (!this.db) { resolve(null); return; }
        try {
          const tx = this.db!.transaction(DB_STORE, 'readonly');
          const req = tx.objectStore(DB_STORE).count();
          req.onsuccess = () => resolve({ entries: req.result });
          req.onerror = () => resolve(null);
        } catch { resolve(null); }
      }).catch(() => resolve(null));
    });
  }
}

/** 全局缓存实例 */
const demCache = new DEMCache();

/**
 * 清空 DEM 瓦片库（含内存缓存）。
 *
 * @unwired 已知未接线（B4829）：**B3002 起设置面板「清除本地缓存」改走 `dem_cache_admin`**
 * （零引擎依赖轻模块），本函数保留但主链不再调用（原文案「设置面板入口调用」已过期）。
 */
export async function clearDemCache(): Promise<void> {
  try {
    await demCache.clear();
  } finally {
    MEMORY_CACHE.clear();
  }
}

/**
 * DEM 瓦片缓存统计（条数/有效期/配额；IndexedDB 不可用返回 null）。
 *
 * @unwired 已知未接线（B4829）：需求⑥ 的缓存统计已由 `dem_cache_admin` 与 `/api/health.caches` 提供，
 * 本函数保留但无 UI/服务端消费者。
 */
export async function getDemCacheStats(): Promise<{ entries: number; ttlDays: number; quotaMB: number } | null> {
  const s = await demCache.getStats();
  if (!s) return null;
  return { entries: s.entries, ttlDays: 30, quotaMB: 200 };
}

// ═══════════════════════════════════════════
// 内存缓存（兼容 Node 端 / 短期快速访问）
// ═══════════════════════════════════════════

/** 内存缓存条目 */
interface MemoryCacheEntry {
  data: DEMGrid;
  timestamp: number;
}

const MEMORY_CACHE = new Map<string, MemoryCacheEntry>();
const MAX_MEMORY_CACHE = 10;
const MEMORY_CACHE_TTL = 10 * 60 * 1000; // 10 分钟

// B3002：向缓存管理面（dem_cache_admin，零引擎依赖轻模块）注册内存清理钩子。
// 设置面板「清除本地缓存」经 admin 面清 IndexedDB 持久层时，若本模块已加载
// （做过阴宅/地形分析），内存缓存（10 分钟 TTL）一并清空；未加载则本就为空。
import { registerMemoryClearHook } from './dem_cache_admin';
registerMemoryClearHook(() => { MEMORY_CACHE.clear(); });

/** DEM 缓存键版本段（v3 = TILE_MAX_GRID_HD 200→256 网格钳制升版，d3eaa9f A5；
 *  B418/R1③：提为导出常量，b418_version_pins.test.ts 钉字面量防静默回退） */
export const DEM_CACHE_KEY_VERSION = 'v3';

/**
 * 缓存键：版本段 + 数据源偏好 + fuse 标记 + 自定义数据集 + bbox + 分辨率 + 网格精度
 * - 版本段（独立于 DB_VERSION；变更格式/网格铡制必须升版防存量脏读）；
 * - 源偏好段：不同 source 请求命中不同键，避免 highres 命中 standard 写入的低精度缓存；
 * - fuse 段：融合网格（fused:* 源名）与单源网格分键，防止双向污染
 *   （融合结果泄漏给非融合调用方 / 非融合缓存使融合请求静默 no-op）；
 * - dataset 段：自定义注入源（custom:*）与默认源链分键。
 */
function cacheKey(
  bbox: [number, number, number, number],
  resolution: number,
  gridSize?: DEMGridSize,
  sourcePref?: DEMSourcePreference,
  fuse?: boolean,
  dataset?: string,
): string {
  const gs = gridSize ? `_${gridSize}` : '';
  const sp = sourcePref ? `_${sourcePref}` : '';
  const fs = fuse ? '_F' : '';
  const ds = dataset ? `_D${dataset}` : '';
  // v3：TILE_MAX_GRID_HD 200→256（d3eaa9f A5）——存量 30 天 TTL 内的 v2 条目是
  // 旧 200-钳制网格，不升版则 A5 对存量用户静默失效（复评 P1）。
  // B418/R1③：版本段提为导出常量，测试钉字面量防静默回退。
  return `${DEM_CACHE_KEY_VERSION}${sp}${fs}${ds}_${bbox.join(',')}_${resolution}${gs}`;
}

// ═══════════════════════════════════════════
// DEM 质量计算工具
// ═══════════════════════════════════════════

/** 各数据源估计垂直精度（米）——出处逐条标注（红线4：无据不臆造） */
const SOURCE_ACCURACY: Record<string, number> = {
  // Terrarium 瓦片底层为 SRTM/GMTED2010/ETOPO1 混合拼接，无单一官方精度口径；
  // σ=10 为工程估值（介于 SRTM ±16m 与 GLO-30 ±4m 之间），无严格出处——如实标注
  'terrarium': 10,
  // Copernicus GLO-30 官方指标：LE90 < 4m（ESA 产品手册）
  'copernicus-gl30': 4,
  // Open-Meteo 基于 Copernicus DEM GLO-90（同族产品，官方 LE90 < 4m；原误标 16 已纠）
  'open-meteo': 4,
  // SRTM 任务指标：绝对垂直误差约 ±16m（NASA JPL SRTM 任务报告）
  'opentopo-srtm30': 16,
  // Mapzen/Nextzen 底层同为 SRTM/GEM 系混合，无官方口径，工程估值
  'open-topo-data-mapzen': 10,
  // ⚠ PALSAR RTC 为 SAR DSM：后向散射含植被冠层偏差（林区可抬升 15-30m），
  // σ=3 仅为占位、当前为死键（custom 源名前缀为 custom:，不会命中此键）——
  // 未来接入前必须完成冠层校正评估，严禁直接以此 σ 参与融合（会把冠层偏差加倍注入林坡）
  'alos-palsar-12m5': 3,
  'synthetic': 999,           // 合成数据无真实精度
};

/** 各数据源显示名称 */
const SOURCE_DISPLAY_NAMES: Record<string, string> = {
  'terrarium': 'Terrarium 瓦片',
  'copernicus-gl30': 'Copernicus GLO-30',
  'open-meteo': 'Open-Meteo 标准',
  'opentopo-srtm30': 'OpenTopoData SRTM',
  'open-topo-data-mapzen': 'Mapzen/Nextzen',
  'synthetic': '合成地形',
};

/**
 * 计算 DEM 质量指示器
 *
 * 规则：
 * - 绿色 ✓ 高精度：分辨率≤30m 且 有效数据≥90%
 * - 黄色 ⚠ 中精度：30–90m 或 70–90%有效
 * - 红色 ✗ 低精度：>90m 或 <70%有效 或 合成数据
 */
function computeDEMQuality(
  source: DEMSourceName,
  resolution: number,
  validRate: number,
): DEMQualityInfo {
  const estimatedAccuracy = SOURCE_ACCURACY[source] ?? 50;
  const isSynthetic = source === 'synthetic';
  let level: DEMQualityLevel;
  if (isSynthetic || resolution > 90 || validRate < 0.7) {
    level = 'low';
  } else if (resolution <= 30 && validRate >= 0.9) {
    level = 'high';
  } else {
    level = 'medium';
  }
  return {
    source: SOURCE_DISPLAY_NAMES[source] || source,
    resolution,
    validRate,
    estimatedAccuracy,
    level,
  };
}

// ═══════════════════════════════════════════
// 主函数 — 多源优先级 + 缓存 + 进度回调
// ═══════════════════════════════════════════

/**
 * 获取 DEM 高程数据（多源优先级 + 缓存 + 进度回调）
 *
 * 数据源优先级（自动/高精度模式，2026-08 精度升级后）：
 *   1. Copernicus GLO-30（30m / ±4m，经 server 代理读 AWS COG，全球最高精度）
 *   2. Terrarium 瓦片（z15 ≈ 4m / ±10m，直连 AWS，无需代理）
 *   3. Open-Meteo（Copernicus GLO-90，90m 网格 / ±4m，无 key 兜底）
 *   4. OpenTopoData SRTM 30m / Mapzen（Node 端专用）
 *   5. 合成地形（降级）
 * 注：原「Open-Meteo 高精度」为伪源（与 standard 同 URL），已删除。
 *
 * 支持通过 options 参数指定数据源偏好和网格精度。
 *
 * @param bbox        [minLng, minLat, maxLng, maxLat]
 * @param resolutionOrOptions  分辨率（米）或选项对象
 * @param onProgress  进度回调 (percent 0–100, message)（兼容旧接口）
 */

// ═══════════════════════════════════════════
// 双源精度加权融合（dragon-vein-overhaul 决策①）
// ═══════════════════════════════════════════

/** 融合第二源额外等待窗口（毫秒）：首胜后其余源可能已在数秒内就绪 */
const FUSE_WAIT_MS = 5000;

/**
 * bilinear 重采样 secondary → primary 网格。
 * 返回 out（重采样值）与 covered 掩膜：secondary bbox 覆盖外的像素 covered=0
 * （越界铸制区值为边缘外推，不可当有效 secondary 参与融合）。
 */
function resampleToGrid(src: DEMGrid, target: DEMGrid): { out: Float32Array; covered: Uint8Array } {
  const out = new Float32Array(target.width * target.height);
  const covered = new Uint8Array(target.width * target.height);
  const [tMinLng, tMinLat, tMaxLng, tMaxLat] = target.bbox;
  const [sMinLng, sMinLat, sMaxLng, sMaxLat] = src.bbox;
  for (let row = 0; row < target.height; row++) {
    const lat = tMaxLat - (row / Math.max(1, target.height - 1)) * (tMaxLat - tMinLat);
    // 覆盖判定：用铸制前的原始坐标判断是否落在 secondary bbox 内（含少量 epsilon 容差）
    const latCovered = lat <= sMaxLat + 1e-9 && lat >= sMinLat - 1e-9;
    let gy = ((sMaxLat - lat) / Math.max(1e-9, sMaxLat - sMinLat)) * (src.height - 1);
    gy = Math.max(0, Math.min(src.height - 1.000001, gy));
    const y0 = Math.floor(gy);
    const fy = gy - y0;
    for (let col = 0; col < target.width; col++) {
      const lng = tMinLng + (col / Math.max(1, target.width - 1)) * (tMaxLng - tMinLng);
      const lngCovered = lng >= sMinLng - 1e-9 && lng <= sMaxLng + 1e-9;
      let gx = ((lng - sMinLng) / Math.max(1e-9, sMaxLng - sMinLng)) * (src.width - 1);
      gx = Math.max(0, Math.min(src.width - 1.000001, gx));
      const x0 = Math.floor(gx);
      const fx = gx - x0;
      const idx0 = y0 * src.width + x0;
      const h00 = src.data[idx0];
      const h10 = fx > 0 && x0 + 1 < src.width ? src.data[idx0 + 1] : h00;
      const h01 = fy > 0 && y0 + 1 < src.height ? src.data[idx0 + src.width] : h00;
      const h11 = fx > 0 && fy > 0 && x0 + 1 < src.width && y0 + 1 < src.height
        ? src.data[idx0 + src.width + 1]
        : (h01 !== h00 ? h01 : h10);
      const oIdx = row * target.width + col;
      out[oIdx] =
        h00 * (1 - fx) * (1 - fy) + h10 * fx * (1 - fy) + h01 * (1 - fx) * fy + h11 * fx * fy;
      covered[oIdx] = latCovered && lngCovered ? 1 : 0;
    }
  }
  return { out, covered };
}

/**
 * 显式相关源黑名单：同族产品误差强相关，不能当独立测量融合（否则双计误差）。
 * copernicus-gl30 与 open-meteo 同为 Copernicus DEM 产品族（GLO-30/GLO-90）。
 */
const CORRELATED_SOURCE_PAIRS: Array<[string, string]> = [
  ['copernicus-gl30', 'open-meteo'],
];

/**
 * B1916：fuse 相关源族短路判定（纯函数，供锁测试）。
 * 链内存在任一相关源对（CORRELATED_SOURCE_PAIRS）→ 无论赢家是谁，
 * 「第二成功源」要么与赢家同族（融合被拒），要么赢家已是非相关单源
 * （此时链内再无独立第二源可融合）。等价于 fuse 收集必空转。
 */
export function fuseFutileForChain(names: string[]): boolean {
  for (let a = 0; a < names.length; a++) {
    for (let b = a + 1; b < names.length; b++) {
      const x = names[a]; const y = names[b];
      if (CORRELATED_SOURCE_PAIRS.some(([p, q]) => (x === p && y === q) || (x === q && y === p))) return true;
    }
  }
  return false;
}

/**
 * 双源逐像素反方差加权融合：h = w_a·h_a + (1-w_a)·h_b，w 由 SOURCE_ACCURACY 的 1/σ² 归一化。
 * 计划中"水体区 GLO-30 权重升高"简化为全域统一权重（OSM 水体掩膜在引擎层而非客户端可得，
 * 记录为已知简化——AGENTS.md 红线4：不臆造，诚实标注）。
 * 防御：合成数据/同精度/权重悬殊/相关源族不融合；NaN 像素与 secondary 覆盖外像素回退 primary。
 */
export function fuseDEMGrids(primary: DEMGrid, secondary: DEMGrid): DEMGrid {
  const sigA = SOURCE_ACCURACY[String(primary.metadata?.source)] ?? 12;
  const sigB = SOURCE_ACCURACY[String(secondary.metadata?.source)] ?? 12;
  if (!Number.isFinite(sigA) || !Number.isFinite(sigB) || sigA <= 0 || sigB <= 0) return primary;
  if (primary.metadata?.synthetic || secondary.metadata?.synthetic) return primary; // 合成数据不参与融合
  const aName = String(primary.metadata?.source ?? 'a');
  const bName = String(secondary.metadata?.source ?? 'b');
  // 相关源族防护（同族误差强相关，反方差公式假设独立测量）
  if (CORRELATED_SOURCE_PAIRS.some(([x, y]) =>
    (aName === x && bName === y) || (aName === y && bName === x))) return primary;
  const invA2 = 1 / (sigA * sigA);
  const invB2 = 1 / (sigB * sigB);
  const wA = invA2 / (invA2 + invB2);
  // B3868：这里的「相等」是**保守不动作**（同精度就不融合、直接返回主源），
  // 不是把缺数据判成通过 —— 用 `fallback-cmp-ok` 标记让闸门跳过（理由必须就地写清）。
  if (sigA === sigB || wA > 0.995 || wA < 0.005) return primary; // fallback-cmp-ok 同精度或权重悬殊时融合无意义
  const { out: resampled, covered } = resampleToGrid(secondary, primary);
  const n = primary.data.length;
  const fused = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    // NaN 防御 + 覆盖外回退：secondary 无效/未覆盖时该像素取 primary 值（不产出 NaN 扩散）
    if (!covered[i] || !Number.isFinite(resampled[i]) || !Number.isFinite(primary.data[i])) {
      fused[i] = primary.data[i];
    } else {
      fused[i] = wA * primary.data[i] + (1 - wA) * resampled[i];
    }
  }
  // 融合后元数据重算：σ_fused = 1/√(1/σa²+1/σb²)；融合是增强而非降级，
  // degraded:false（yin/index.ts 的 degraded 分支仅触发"质量降级"警告，对融合结果不适用），
  // warning 保留诚实文案（含已知简化说明）
  const sigFused = 1 / Math.sqrt(invA2 + invB2);
  const pMeta = primary.metadata ?? {} as DEMMetadata;
  const fusedQuality = {
    ...(pMeta.quality ?? { source: 'fused' as const, resolution: primary.resolution, validRate: pMeta.validRate ?? 1, level: 'medium' as const }),
    estimatedAccuracy: Math.round(sigFused * 10) / 10,
  };
  return {
    ...primary,
    data: fused,
    metadata: {
      ...pMeta,
      source: `fused:${aName}+${bName}` as unknown as DEMSourceName,
      degraded: false,
      warning: `双源融合 ${Math.round(wA * 100)}%:${Math.round((1 - wA) * 100)}%（${aName}⊕${bName}，反方差加权，融合后估计垂直精度约 ±${sigFused.toFixed(1)}m；水体区差异化权重未实施），仅供形峦参考`,
      synthetic: false,
      quality: fusedQuality,
    },
  };
}

export async function fetchTerrainData(
  bbox: [number, number, number, number],
  resolutionOrOptions?: number | FetchTerrainOptions,
  onProgress?: (percent: number, message: string) => void,
): Promise<DEMGrid> {
  // 参数兼容：支持旧接口 (bbox, resolution, onProgress) 和新接口 (bbox, options)
  const opts: FetchTerrainOptions =
    typeof resolutionOrOptions === 'object'
      ? resolutionOrOptions
      : { resolution: resolutionOrOptions, onProgress };
  const progress = opts.onProgress || onProgress;
  const res = opts.resolution || 30;
  const gridSize: DEMGridSize = opts.gridSize || 'standard';
  const sourcePref: DEMSourcePreference = opts.source || 'auto';
  // 网格上限按源分类：瓦片/COG 源（一次拉取、无逐点成本）允许更密网格；
  // 逐点 API 源（Open-Meteo/OpenTopoData，逐点请求 + 限流）维持原上限防 429。
  const effectiveMaxGrid = gridSize === 'hd' ? MAX_GRID_HD : MAX_GRID;
  const tileMaxGrid = gridSize === 'hd' ? TILE_MAX_GRID_HD : TILE_MAX_GRID;
  const key = cacheKey(bbox, res, gridSize, sourcePref, opts.fuse, opts.opentopodataDataset);

  // 1. 检查内存缓存
  const memCached = MEMORY_CACHE.get(key);
  if (memCached && Date.now() - memCached.timestamp < MEMORY_CACHE_TTL) {
    progress?.(100, '已使用内存缓存地形数据');
    return memCached.data;
  }

  // 2. 检查 IndexedDB 持久缓存
  progress?.(5, '检查本地缓存...');
  const dbCached = await demCache.get(key);
  if (dbCached) {
    MEMORY_CACHE.set(key, { data: dbCached, timestamp: Date.now() });
    progress?.(100, '已使用本地缓存地形数据');
    return dbCached;
  }

  // 3. 按数据源偏好构建尝试顺序
  // 数据源（2026-08 精度升级后）：
  //   copernicus-gl30：Copernicus GLO-30（30m / ±4m，经 server 代理读 AWS COG，全球最高精度）
  //   terrarium：Terrarium 瓦片（z15 ≈ 4m / ±10m，经服务端代理 /api/tiles/terrarium 出站）
  //   open-meteo：Copernicus GLO-90 逐点 API（90m 网格 / ±4m，无 key 兜底）
  // 注：原「Open-Meteo 高精度」为伪源（与 standard 同 URL），已删除。
  type SourceEntry = { name: DEMSourceName; fn: (b: typeof bbox, r: number, maxG: number, p: typeof progress) => Promise<DEMGrid | null> };
  const nodeOnlySources: SourceEntry[] = typeof window === 'undefined'
    ? [
        { name: 'opentopo-srtm30', fn: (b, r, mg, p) => fetchFromOpenTopoData(b, r, mg, p) },
        { name: 'open-topo-data-mapzen', fn: (b, r, mg, p) => fetchFromMapzen(b, r, mg, p) },
      ]
    : [];
  /**
   * B3760/B4044：terrarium 需要能解 PNG —— 浏览器用 `createImageBitmap + OffscreenCanvas`，
   * **Node（服务端跑引擎）用 `pngjs`**（B4044 补）。
   * 此前 Node 被"按能力排除"，导致服务端只剩慢源 ⇒ 必定合成地形（B4043 的根因）。
   */
  const canDecodeTiles = (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function')
    || typeof window === 'undefined';
  const tileSources: SourceEntry[] = canDecodeTiles
    ? [{ name: 'terrarium', fn: (b, r, mg, p) => fetchFromTerrarium(b, r, tileMaxGrid, p) }]
    : [];
  let sources: SourceEntry[];
  // 配置驱动自定义 OpenTopoData 兼容源（ALOS 类真实注入点）：传数据集名即追加到链尾
  if (opts.opentopodataDataset && /^[a-z0-9_-]{1,64}$/.test(opts.opentopodataDataset)) {
    const dsUrl = `https://api.opentopodata.org/v1/${opts.opentopodataDataset}`;
    sources = [{ name: `custom:${opts.opentopodataDataset}`, fn: (b, r, mg, p) => fetchFromOpenTopoData(b, r, mg, p, dsUrl) }];
  } else if (sourcePref === 'synthetic') {
    sources = []; // 跳过所有真实源，直接合成
  } else if (sourcePref === 'standard') {
    // standard：terrarium 最快（服务端代理出站），open-meteo 兜底；跳过 copernicus 代理等待
    sources = [
      ...tileSources,
      { name: 'open-meteo', fn: (b, r, mg, p) => fetchFromOpenMeteo(b, r, mg, p) },
      ...nodeOnlySources,
    ];
  } else if (sourcePref === 'highres') {
    /**
     * B5639 —— **`highres` 必须真的"钉死 GLO-30"**（用户实测：选「高精度（GLO-30）」却出 Terrarium 分）。
     *
     * 现场：`auto` 与 `highres` 落进同一个 else，链同为 [copernicus, terrarium, open-meteo]，
     * 而竞速是**先到先得**（注释原文"优先级让位于速度"）。Terrarium 通常快几百 ms ⇒
     * 选 GLO-30 也照样用 Terrarium 出分（实测 A 组：terrarium 682ms 胜 copernicus 972ms）。
     *
     * 修：highres **只放 copernicus 一个源**；失败/超时才降级（`highresFallback`），
     * 并在 metadata 里**明示降级**（不静默换源）。
     */
    sources = [
      { name: 'copernicus-gl30', fn: (b, r, mg, p) => fetchFromCopernicusGl30(b, r, tileMaxGrid, p) },
    ];
  } else {
    // auto：多源竞速（先到先得），Copernicus → Terrarium → Open-Meteo
    sources = [
      { name: 'copernicus-gl30', fn: (b, r, mg, p) => fetchFromCopernicusGl30(b, r, tileMaxGrid, p) },
      ...tileSources,
      { name: 'open-meteo', fn: (b, r, mg, p) => fetchFromOpenMeteo(b, r, mg, p) },
      ...nodeOnlySources,
    ];
  }
  /** B5639：highres 的降级链（只在前一阶段失败后才动用） */
  const highresFallback: SourceEntry[] = sourcePref === 'highres'
    ? [...tileSources, { name: 'open-meteo', fn: (b: typeof bbox, r: number, mg: number, p: typeof progress) => fetchFromOpenMeteo(b, r, mg, p) }, ...nodeOnlySources]
    : [];

  // 4. 并行尝试各数据源：early-exit race（评审SHOULD-FIX：Promise.allSettled等待所有源，最坏仍8s；
  // 改为先到先得，terrarium 2s返回时总耗时直接降到2s，不等待copernicus 8s超时）。
  // 每个源最多8s超时，取第一个成功结果；全部失败则走合成降级。
  // 注意：优先级让位于速度——copernicus(±4m)虽精度最高但通常最慢，terrarium(±10m)足够多数场景。
  /**
   * B5639：**highres 的超时要与服务端预算匹配**。
   * 服务端 `/api/dem/copernicus` 冷启动可达 40–90s（服务端注释实录 43.6s），
   * 而客户端一律 8s ⇒ 冷缓存时 GLO-30 "连竞速资格都没有"（用户实测 D 组 5→6s 仍被判超时）。
   * 默认 45s，可用 `DEM_HIGHRES_TIMEOUT_MS` 覆盖（30_000–120_000）。
   */
  const DEM_HIGHRES_TIMEOUT = highresTimeoutMs(typeof process !== 'undefined' ? process.env?.DEM_HIGHRES_TIMEOUT_MS : undefined);
  const DEM_SOURCE_TIMEOUT = sourcePref === 'highres' ? DEM_HIGHRES_TIMEOUT : 8000;
  const mergedProgress = progress
    ? (pct: number, msg: string) => { if (pct >= 100) progress(100, msg); else progress(10 + Math.round(pct * 0.2), msg); }
    : undefined;
  // early-exit race：等待首个"有效"结果。注意不能用 Promise.race 直接收——
  // 首个源快速失败(null)会截断其他仍在跑的源。用手动计数：任一成功即 resolve，
  // 全部失败(超时/异常)才 resolve null（合成降级）。
  // fuse 开启：赢家确定后其余源仍在后台跑，把后续成功结果也收集进数组（供融合挑选第二源）。
  // fuse 开启且多源时才收集第二源；单源链（custom 独占模式）无第二源，等待纯属浪费
  const fuseEligible = !!opts.fuse && sources.length > 1;
  // B1916：相关源族短路——若链内源两两同族（CORRELATED_SOURCE_PAIRS 全覆盖），
  // 任意第二源融合都会被 fuseDEMGrids 拒绝（相关源族返回 primary），fuse 无意义。
  // 此时禁用 fuse 收集：省 FUSE_WAIT_MS(5s) 等待与后台源（open-meteo 全网格批次链）
  // 的无谓出站配额（B1914 日志归因：0929 elevation 风暴 40+/min 主要来自该路径）。
  const fuseCollect = fuseEligible && !fuseFutileForChain(sources.map(s => s.name));
  // 后台源剩余计数（胜者确定后其余源仍在跑，供 fuse 等待轮询判断提前退出）
  let remainingSources = sources.length;
  const settledSuccesses: Array<{ src: SourceEntry; result: DEMGrid }> = [];
  // sources 为空（sourcePref='synthetic'，用户选合成地形离线模式）时直接走合成降级——
  // 修复：竞速 Promise 在空源时永不 resolve，导致分析在 5% 处永久挂起（缺陷早于 6908dea 存在，
  // git show 6908dea^ 已含同结构；本次随修复清单一并处理）
  let firstSuccess = sources.length === 0
    ? await Promise.resolve(null as { src: SourceEntry; result: DEMGrid } | null)
    : await new Promise<{ src: SourceEntry; result: DEMGrid } | null>((resolveAll) => {
    let settledWinner = false;
    // B3759：**每个源的结果都要留痕**。此前只有例外会打一行 `xxx failed`，而"超时返回 null"
    // 与"成功但校验不通过"完全静默——实测 `fetchTerrainData(hd)` 8.2s 后直接变合成地形，
    // 日志里什么都查不到（`/api/dem/copernicus` 单独 curl 却是 200/5.4s 有真实高程）。
    // 这一行 `[DEM] 源结果:` 让人不用再猜"到底是谁失败、为什么失败"。
    const sourceOutcomes: Array<{ name: string; ms: number; result: 'ok' | 'timeout' | 'null' | 'error'; detail?: string }> = [];
    const logOutcomes = () => {
      logger.warn('dem', `[DEM] 源结果: ${sourceOutcomes.map((o) => `${o.name}=${o.result}${o.detail ? `(${o.detail})` : ''}@${o.ms}ms`).join(' | ')}`);
    };
    for (const src of sources) {
      (async () => {
        let result: DEMGrid | null = null;
        const tSrc = Date.now();
        let outcome: 'ok' | 'timeout' | 'null' | 'error' = 'null';
        let detail: string | undefined;
        try {
          let timedOut = false;
          result = await Promise.race([
            src.fn(bbox, res, effectiveMaxGrid, mergedProgress),
            new Promise<null>((resolve) => setTimeout(() => { timedOut = true; resolve(null); }, DEM_SOURCE_TIMEOUT)),
          ]);
          outcome = result ? 'ok' : (timedOut ? 'timeout' : 'null');
          if (!result) detail = timedOut ? `${DEM_SOURCE_TIMEOUT}ms` : '源返回 null（网络/限流/校验不通过）';
        } catch (e) {
          outcome = 'error';
          detail = (e as Error)?.message?.slice(0, 80);
          logger.warn('dem', `[DEM] ${src.name} failed:`, e);
        }
        sourceOutcomes.push({ name: src.name, ms: Date.now() - tSrc, result: outcome, detail });
        if (result) {
          settledSuccesses.push({ src, result });
          if (!settledWinner) {
            settledWinner = true;
            resolveAll({ src, result });
          }
        }
        if (--remainingSources === 0) {
          logOutcomes(); // 所有源都已结束：这一行就是"为什么用合成地形"的答案
          if (!settledWinner) resolveAll(null);
        }
      })();
    }
  });

  /**
   * B5639 —— **highres 降级阶段**（GLO-30 失败/超时后才动用 Terrarium/Open-Meteo）。
   * 这里不复用上面的竞速（那是多源 + fuse 收集的复杂路径）；降级只取"第一个成功"，且**标记降级**。
   */
  let highresDegraded = false;
  if (!firstSuccess && highresFallback.length > 0) {
    progress?.(30, `GLO-30 未在 ${Math.round(DEM_HIGHRES_TIMEOUT / 1000)}s 内返回，降级 Terrarium/Open-Meteo…`);
    firstSuccess = await new Promise<{ src: SourceEntry; result: DEMGrid } | null>((resolveOne) => {
      let remaining = highresFallback.length;
      let done = false;
      for (const src of highresFallback) {
        (async () => {
          const t0 = Date.now();
          let result: DEMGrid | null = null;
          let outcome = 'null';
          try {
            let timedOut = false;
            result = await Promise.race([
              src.fn(bbox, res, effectiveMaxGrid, mergedProgress),
              new Promise<null>((resolve) => setTimeout(() => { timedOut = true; resolve(null); }, DEM_SOURCE_TIMEOUT)),
            ]);
            outcome = result ? 'ok' : (timedOut ? 'timeout' : 'null');
          } catch (e) {
            outcome = 'error';
            logger.warn('dem', `[DEM] ${src.name} failed:`, e);
          }
          logger.warn('dem', `[DEM] highres 降级源: ${src.name}=${outcome}@${Date.now() - t0}ms`);
          if (result && !done) { done = true; highresDegraded = true; resolveOne({ src, result }); }
          if (--remaining === 0 && !done) { done = true; resolveOne(null); }
        })();
      }
    });
  }

  if (firstSuccess) {
    const { src, result } = firstSuccess;
    const srcLabel = SOURCE_DISPLAY_NAMES[src.name] || src.name;
    progress?.(10, `正在获取地形数据（${srcLabel}）...`);
    const meta = result.metadata || {} as DEMMetadata;
    meta.source = src.name;
    meta.quality = computeDEMQuality(src.name, result.resolution, meta.validRate ?? 1);
    meta.gridSize = gridSize;
    if (highresDegraded) {
      // B5639：降级必须**写在结果里**（面板/报告都能看到"你要的是 GLO-30，实际用的是 X"）
      meta.degraded = true;
      (meta as { degradationReason?: string }).degradationReason =
        `GLO-30 未在 ${Math.round(DEM_HIGHRES_TIMEOUT / 1000)}s 内返回，已降级 ${srcLabel}（精低一档，边界/微地形判据谨慎）`;
      meta.warning = (meta.warning ? `${meta.warning}；` : '') + (meta as { degradationReason?: string }).degradationReason;
    }
    result.metadata = meta;

    // 先缓存单源结果（防融合等待/融合中途异常时连单源结果也未缓存），融合成功后覆写
    await cacheResult(key, result);

    // fuse 开启：首胜后等待 ≤FUSE_WAIT_MS 收集第二个成功源并按精度反方差加权融合。
    // 等待优化：250ms 轮询提前退出（第二源已就绪 / 后台 pending 全归零），不再无条件睡满 5s。
    if (fuseCollect) {
      try {
        const t0 = Date.now();
        const hasSecond = () => settledSuccesses.some(r => r.src !== src && !r.result.metadata?.synthetic);
        while (Date.now() - t0 < FUSE_WAIT_MS && !hasSecond() && remainingSources > 0) {
          await new Promise<void>((r) => setTimeout(r, 250).unref?.());
        }
      } catch { /* 浏览器/Node 兼容 */ }
      const second = settledSuccesses.find(r => r.src !== src && !r.result.metadata?.synthetic);
      if (second) {
        progress?.(20, `融合第二高程源（${SOURCE_DISPLAY_NAMES[second.src.name] || second.src.name}）...`);
        const fused = fuseDEMGrids(result, second.result);
        if (fused !== result) {
          await cacheResult(key, fused);
          progress?.(100, '已获取融合地形数据（双源反方差加权）');
          return fused;
        }
      }
    }

    progress?.(100, `已获取真实高程地形数据（${srcLabel}）`);
    return result;
  }

  // 5. 所有真实数据源均不可用：生成合成 DEM（平坦地形作为终极降级）
  progress?.(60, '所有在线数据源不可用，使用平坦地形降级数据...');
  const syntheticDem = generateSyntheticDEM(bbox, res, 'flat');
  const synMeta: DEMMetadata = {
    source: 'synthetic',
    actualResolution: syntheticDem.resolution,
    validRate: 1,
    degraded: true,
    synthetic: true,
    warning: '所有真实数据源均不可用，当前为客户端合成地形数据，仅用于演示，不可替代真实测绘数据',
    quality: computeDEMQuality('synthetic', syntheticDem.resolution, 1),
    gridSize,
  };
  syntheticDem.metadata = synMeta;
  await cacheResult(key, syntheticDem);
  progress?.(100, '已生成近似地形数据（请留意数据质量警告）');
  return syntheticDem;
}

// ═══════════════════════════════════════════
// 首选数据源：Open-Meteo Elevation API（POST，更稳定）
// ═══════════════════════════════════════════

// 首选：Open-Meteo（稳定、无 CORS、无 API Key；基于 Copernicus GLO-90，±4m 级）
// 代理模式：POST /api/dem/elevation（服务端逐点转发 Open-Meteo，body 格式完全一致）
// B3755：站内代理路径在 Node 侧必须绝对化（否则 `fetch('/api/dem/elevation')` 直接抛错，
// 逐点高程永远走不到代理，只能落回合成地形）。统一在读取处套 `selfUrl()`。
const OPEN_METEO_URL_RAW = TILE_PROXY_ENABLED ? '/api/dem/elevation' : 'https://api.open-meteo.com/v1/elevation';
const OPEN_METEO_URL = OPEN_METEO_URL_RAW.startsWith('/') ? selfUrl(OPEN_METEO_URL_RAW) : OPEN_METEO_URL_RAW;

/**
 * B1152：服务端代理请求有界重试（仅 5xx/网络错误）。
 * 背景：0915/0917 日志实测 POST /api/dem/elevation 502 率 40%+——B526 全局熔断
 * 开启期（NET_BREAK_MS=30s）请求快速 502 级联；客户端此前零重试，
 * 单次熔断窗口内请求直接降级到低精度源。本重试 5s/10s 退避 ×2（累计 ≤15s+单次耗时），
 * 可跨过熔断半开点重试主源，不引入缓存、不影响确定性。
 * 仅限同源 /api/ 路径（直连外部 API 的调用方已有各自重试逻辑，不重复）。
 */
export async function fetchDemProxyWithRetry(
  url: string,
  init?: RequestInit,
  opts: { retries?: number; backoffMs?: number[] } = {},
): Promise<Response> {
  const isProxyPath = url.startsWith('/api/');
  // B3755 续：**站内代理路径在 Node 里必须绝对化**。此前这里直接 `fetch('/api/dem/copernicus?…')`，
  // 服务端跑引擎时立即抛 `Failed to parse URL`，再被 `retries=2` 的 5s/10s 退避放大成 ~8s 纯等待，
  // 最后 Copernicus 主源落败 → `fetchTerrainData` 降级为**合成 DEM**（报告里只有一行警告）。
  // 实测：`demMs 8,105` 且 `demSynthetic:true`，而同参数 curl `/api/dem/copernicus` 200/5.4s 正常。
  const url2 = isProxyPath ? selfUrl(url) : url;
  const retries = isProxyPath ? Math.max(0, opts.retries ?? 2) : 0;
  const backoff = opts.backoffMs ?? [5000, 10000];
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const wait = backoff[Math.min(attempt - 1, backoff.length - 1)];
      logger.warn('dem', `DEM 代理请求失败（第${attempt}次重试，${wait / 1000}s 后）`);
      await new Promise(r => setTimeout(r, wait));
    }
    try {
      const resp = await fetch(url2, init);
      // 仅数值型 status>=500（含熔断级联 502）才重试；4xx（鉴权/参数）与 status 缺失
      // （测试 mock / 非 fetch Response，见 B1154 回归）不重试直接返回，
      // 避免 8s 源竞速窗口被退避挤兑导致 Copernicus 主源落败降级。
      if (!(typeof resp.status === 'number' && resp.status >= 500)) return resp;
      if (attempt === retries) return resp;
      lastErr = new Error(`HTTP ${resp.status}`);
    } catch (e) {
      // 网络错误（含 AbortError）→ 重试
      lastErr = e;
      if (attempt === retries) throw e;
    }
  }
  throw lastErr;
}
// 备选：OpenTopoData SRTM 30m
const OPENTOPODATA_URL = 'https://api.opentopodata.org/v1/srtm30m';
// Mapzen/Nextzen 全球 DEM 瓦片（备用）
const MAPZEN_DEM_URL = 'https://api.opentopodata.org/v1/mapzen';
// OpenStreetMap Overpass API（水体/道路查询）：发布架构默认经服务端代理出站
// （POST /api/geo/overpass-proxy，body {ql} JSON 与服务端协议对齐，服务端内部轮询镜像+缓存）；
// 仅构建期显式关闭代理（TILE_PROXY_ENABLED=false）时直连 overpass-api.de（form-encoded data=）。
const OSM_OVERPASS_URL_DIRECT = 'https://overpass-api.de/api/interpreter';
const OVERPASS_PROXY_URL = '/api/geo/overpass-proxy';

/** Open-Meteo 每批最大坐标数（API 硬限制每次最多 100 个点，超出返回 400） */
const OPEN_METEO_BATCH_SIZE = 100;
/** OpenTopoData 每批最大坐标数（OpenTopoData GET URL 长度限制，保持 100） */
const OPEN_TOPO_BATCH_SIZE = 100;
/** OpenTopoData 批次间隔（毫秒）— 3 秒避免 429 限流 */
const OPEN_TOPO_BATCH_DELAY = 3000;
/** Open-Meteo 批次间隔（毫秒）— 3 秒避免 429 限流 */
const OPEN_METEO_BATCH_DELAY = 3000;
/** 网络异常重试间隔（毫秒） */
const RETRY_BASE_DELAY = 2000;
/** 网格最大尺寸（标准模式） */
const MAX_GRID = 50;
/** 网格最大尺寸（高清模式 100×100） */
const MAX_GRID_HD = 100;
/** 瓦片/COG 源网格最大尺寸（标准模式，100×100；瓦片一次拉取无逐点成本，可更密） */
const TILE_MAX_GRID = 100;
/** 瓦片/COG 源网格最大尺寸（高清模式 256×256；A5：200→256，hd+10km 窗分辨率
 *  从 ~100m/格 提至 ~78m/格。注：源内 ×1.5 降档步进粒度使部分 bbox 档位仍落在 198，
 *  完整解法需改 5 处降档循环为直接计算，改动面大未做） */
const TILE_MAX_GRID_HD = 256;
/** 网格最小尺寸 */
const MIN_GRID = 30; // 之前是10，太低；确保最小采样密度足够
/** 429 限流时最大重试次数 */
const MAX_RETRIES = 3;
/** 连续 429 限流达到此阈值时立即放弃该数据源，返回 null 让调用方切换下一源 */
const MAX_CONSECUTIVE_429 = 2;
const MAX_CONSECUTIVE_5XX = 4; // 连续 5xx 服务端故障达阈值立即降级（防 55 批次逐个重试拖时）
/** 限流时已获取有效数据比例达此阈值则降级保留返回，不再丢弃重切数据源 */
const RATE_LIMIT_KEEP_RATIO = 0.6;

/**
 * 探测请求：在发批量请求前，先发 1 个单点探测请求。
 * 如果被 429 限流或不可用，直接跳过该数据源，不浪费时间。
 *
 * @param url       API 端点 URL
 * @param method    请求方法（'POST' for Open-Meteo, 'GET' for OpenTopoData）
 * @param probeLat  探测点纬度
 * @param probeLng  探测点经度
 * @param sourceName 数据源名称（日志用）
 * @returns true 表示数据源可用，false 表示被限流或不可用
 */
async function probeDEMSource(
  url: string,
  method: 'GET' | 'POST',
  probeLat: number,
  probeLng: number,
  sourceName: string,
): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    let resp: Response;
    if (method === 'POST') {
      resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ latitude: [probeLat], longitude: [probeLng] }),
        signal: controller.signal,
      });
    } else {
      resp = await fetch(`${url}?locations=${probeLat},${probeLng}`, {
        signal: controller.signal,
      });
    }
    clearTimeout(timeoutId);

    if (resp.status === 429) {
      logger.warn('dem', `[DEM] ${sourceName} 探测请求被限流(429)，跳过该数据源`);
      return false;
    }
    if (!resp.ok) {
      logger.warn('dem', `[DEM] ${sourceName} 探测请求失败(HTTP ${resp.status})，跳过该数据源`);
      return false;
    }
    logger.info('dem', `[DEM] ${sourceName} 探测请求成功，开始批量获取`);
    return true;
  } catch (err) {
    logger.warn('dem', `[DEM] ${sourceName} 探测请求异常，跳过该数据源:`, err);
    return false;
  }
}

/**
 * 用已获取有效数据的平均值填充 NaN 值
 * 确保返回的 DEM 网格无 NaN，让地图能正常渲染
 */
function fillNaNWithAverage(elevations: number[]): number[] {
  const validValues = elevations.filter(e => !isNaN(e) && e !== null && e !== undefined);
  if (validValues.length === 0) return elevations; // 全部无效，返回原数组让上层处理
  if (validValues.length === elevations.length) return elevations; // 全部有效，无需填充

  const avg = validValues.reduce((a, b) => a + b, 0) / validValues.length;
  const filledCount = elevations.length - validValues.length;
  logger.info('dem', `[DEM] 使用平均值(${avg.toFixed(1)}m)填充 ${filledCount} 个无效高程点（共${elevations.length}个点）`);
  return elevations.map(e => (isNaN(e) || e === null || e === undefined) ? avg : e);
}

// ═══════════════════════════════════════
// 最高优先级数据源：Terrarium 高程瓦片（AWS S3 公开桶）
// ═══════════════════════════════════════

/** Terrarium 瓦片 URL 前缀（代理模式经服务端 /api/tiles/terrarium 出站；构建期关闭代理时直连 AWS 公开桶） */
/** Terrarium 服务最高 zoom 级（官方 z0-15；40°N 时 z15 ≈ 3.7m） */
/**
 * terrarium 瓦片最大 zoom —— **B4044c 实测后从 15 降到 13**。
 *
 * 实测（2026-11-08，本机）：
 *   z15 单块 **~10.0s**（4m/px）⇒ 超 8s 源级预算 ⇒ 每次必 null（这就是"服务端 terrarium 一直失败"的最后一层）；
 *   z13 单块 **2.0–3.2s**（19m/px），1km 窗口 1–2 块 ⇒ 稳进预算。
 *
 * 19m/px 仍优于 open-meteo(90m) / 且远快于 copernicus COG（2.4MB/块 4.5s × 4–6 块）。
 * 精度 vs 可用性的取舍：**拿得到的 19m > 拿不到的 4m**（此前 z15 的结果是"全合成地形"）。
 */
const TERRARIUM_MAX_ZOOM = 13;
/** 单次分析最多拉取瓦片数（2026-08 精度升级 12→48：5km bbox z15 需 25 张、6.75km z15 需 36 张，放开后可达源极限） */
const TERRARIUM_MAX_TILES = 48;

/** Web Mercator：经纬度 → 瓦片浮点坐标（export 供单测） */
export function lngLatToTileFloat(lng: number, lat: number, zoom: number): { x: number; y: number } {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  };
}

/** 拉取并解码单张 Terrarium 编码瓦片：elevation = (R*256 + G + B/256) - 32768 */
async function fetchTerrariumTile(
  tileUrl: string,
  zoom: number, x: number, y: number,
): Promise<{ elev: Float32Array; size: number } | null> {
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);
    const resp = await fetch(`${tileUrl}/${zoom}/${x}/${y}.png`, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!resp.ok) return null;
    const blob = await resp.blob();
    /**
     * B4044 — **服务端也能解 terrarium**（此前 Node 因缺 `createImageBitmap/OffscreenCanvas`
     * 被"按能力排除"，于是服务端跑引擎只剩 copernicus（27s，超 8s 预算）/逐点 API（更慢）
     * ⇒ **必定降级合成地形**，这才是 B4043 里"所有分析都在合成地形上"的直接原因）。
     *
     * 实测（2026-11-08）：terrarium 瓦片 **2.0–3.2s / 21–27KB**，一块 z13 就能覆盖 1km 窗口；
     * 而 copernicus COG 单块 2.4MB / 4.5s、要 4–6 块。差一个数量级。
     *
     * 实现：Node 侧用 `pngjs` 同步解码（前端保持 ImageBitmap 路径，`import('pngjs')` 在浏览器里
     * 不会被走到 —— 用 `typeof window === 'undefined'` 分流，且是**动态 import**（不进首屏 bundle））。
     */
    if (typeof createImageBitmap === 'function' && typeof OffscreenCanvas === 'function') {
      const bitmap = await createImageBitmap(blob);
      const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.drawImage(bitmap, 0, 0);
      const img = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
      const elev = new Float32Array(bitmap.width * bitmap.height);
      for (let i = 0; i < elev.length; i++) {
        elev[i] = (img.data[i * 4] * 256 + img.data[i * 4 + 1] + img.data[i * 4 + 2] / 256) - 32768;
      }
      return { elev, size: bitmap.width };
    }
    if (typeof window === 'undefined') {
      const raw = new Uint8Array(await blob.arrayBuffer());
      const { PNG } = await import('pngjs');
      /**
       * B4044d — **pngjs 要的是 Node `Buffer`，不是 `Uint8Array`**。
       * 实测报错：`data.readUInt32BE is not a function`（pngjs 内部按 Buffer API 读块头）。
       * 用 `node:buffer` 显式取（前端 bundle 不会走到这个分支，也不会打包 node 模块）。
       */
      const { Buffer: NodeBuffer } = await import('node:buffer');
      const png = PNG.sync.read(NodeBuffer.from(raw));
      const elev = new Float32Array(png.width * png.height);
      for (let i = 0; i < elev.length; i++) {
        elev[i] = (png.data[i * 4] * 256 + png.data[i * 4 + 1] + png.data[i * 4 + 2] / 256) - 32768;
      }
      return { elev, size: png.width };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * 从 Terrarium 编码高程瓦片构建 DEM 网格（通用瓦片源实现）
 *
 * 相比逐点 API：一次分析仅需若干张 PNG 瓦片（各约数十 KB）并行拉取，
 * 无 429 限流、无 CORS 限制，未缓存区域也能秒级出图。
 * 浏览器用 `createImageBitmap/OffscreenCanvas`；**Node 用 `pngjs`**（B4044）。
 * （此前写死"Node 端返回 null"，导致服务端只剩慢源 ⇒ 必定合成地形。）
 *
 * @param tileUrl   瓦片 URL 前缀（不含 /z/x/y.png）
 * @param sourceName 数据源标识（terrarium / 其他瓦片源）
 * @param maxZoom   瓦片服务最高 zoom 级（terrarium=15；30m 级源=14，再高无数据）
 */
async function fetchFromTileSource(
  tileUrl: string,
  sourceName: DEMSourceName,
  maxZoom: number,
  bbox: [number, number, number, number],
  resolution: number,
  maxGrid: number = MAX_GRID,
  onProgress?: (percent: number, message: string) => void,
): Promise<DEMGrid | null> {
  /**
   * B4044b — **删掉这行"浏览器能力守卫"**（它是 B4044 之前"服务端永远合成地形"的最后一道锁）。
   *
   * 实测：改完源链允许 Node 解 terrarium 后，源结果行变成 `terrarium=null(源返回 null)@6ms` ——
   * 6ms 说明不是网络，而是函数**进门就被这行 return null 拦掉**。
   * 解码能力已在 `fetchTerrariumTile` 内部**按能力分流**（浏览器 ImageBitmap / Node pngjs），
   * 这里再判一次等于把服务端永远挡在门外。
   */
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const lngSpan = maxLng - minLng;
  const latSpan = maxLat - minLat;
  if (lngSpan <= 0 || latSpan <= 0) return null;
  const midLat = (minLat + maxLat) / 2;
  const metersPerDegLng = 111000 * Math.cos(midLat * Math.PI / 180);
  const metersPerDegLat = 111000;

  // 网格尺寸与其他源同规则：目标每像素 ≈ resolution 米，超限则放大像素间距
  const initialResolution = resolution;
  let actualResolution = resolution;
  let idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
  let idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);
  while (idealWidth > maxGrid || idealHeight > maxGrid) {
    actualResolution *= 1.5;
    idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
    idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);
  }
  const width = Math.min(maxGrid, Math.max(MIN_GRID, idealWidth));
  const height = Math.min(maxGrid, Math.max(MIN_GRID, idealHeight));

  // 选择 zoom：瓦片地面分辨率(156543·cos(lat)/2^z)不粗于目标分辨率，且瓦片总数受限
  let zoom = Math.min(maxZoom, Math.max(6, Math.ceil(
    Math.log2(156543.03 * Math.cos(midLat * Math.PI / 180) / Math.max(actualResolution, 10)),
  )));
  let minT = lngLatToTileFloat(minLng, maxLat, zoom);
  let maxT = lngLatToTileFloat(maxLng, minLat, zoom);
  let tileCount = (Math.floor(maxT.x) - Math.floor(minT.x) + 1) * (Math.floor(maxT.y) - Math.floor(minT.y) + 1);
  while (tileCount > TERRARIUM_MAX_TILES && zoom > 4) {
    zoom--;
    minT = lngLatToTileFloat(minLng, maxLat, zoom);
    maxT = lngLatToTileFloat(maxLng, minLat, zoom);
    tileCount = (Math.floor(maxT.x) - Math.floor(minT.x) + 1) * (Math.floor(maxT.y) - Math.floor(minT.y) + 1);
  }

  const minTX = Math.floor(minT.x), maxTX = Math.floor(maxT.x);
  const minTY = Math.floor(minT.y), maxTY = Math.floor(maxT.y);
  logger.info('dem', `${sourceName} 网格 ${width}×${height}，z${zoom} 瓦片 ${tileCount} 张`);
  onProgress?.(15, `正在获取 ${SOURCE_DISPLAY_NAMES[sourceName] || sourceName} 高程瓦片（${tileCount} 张，z${zoom}）...`);

  // 并行拉取全部瓦片
  const tiles = new Map<string, { elev: Float32Array; size: number }>();
  const jobs: Promise<void>[] = [];
  for (let tx = minTX; tx <= maxTX; tx++) {
    for (let ty = minTY; ty <= maxTY; ty++) {
      jobs.push(fetchTerrariumTile(tileUrl, zoom, tx, ty).then(t => { if (t) tiles.set(`${tx}_${ty}`, t); }));
    }
  }
  await Promise.all(jobs);
  if (tiles.size === 0) {
    logger.warn('dem', `${sourceName} 瓦片全部获取失败，尝试下一数据源`);
    return null;
  }
  onProgress?.(60, `瓦片解码完成（${tiles.size}/${tileCount}），正在重采样...`);

  // 双线性重采样到目标网格（邻域钳制在瓦片内，跨瓦片缝隙退化为边缘采样）
  const data = new Float32Array(width * height);
  let validCount = 0;
  for (let r = 0; r < height; r++) {
    const lat = maxLat - (r / (height - 1)) * latSpan;
    for (let c = 0; c < width; c++) {
      const lng = minLng + (c / (width - 1)) * lngSpan;
      const t = lngLatToTileFloat(lng, lat, zoom);
      const tx = Math.floor(t.x), ty = Math.floor(t.y);
      const tile = tiles.get(`${tx}_${ty}`);
      if (!tile) { data[r * width + c] = NaN; continue; }
      const size = tile.size;
      const px = Math.min(size - 1, Math.max(0, (t.x - tx) * size - 0.5));
      const py = Math.min(size - 1, Math.max(0, (t.y - ty) * size - 0.5));
      const x0 = Math.floor(px), y0 = Math.floor(py);
      const x1 = Math.min(size - 1, x0 + 1), y1 = Math.min(size - 1, y0 + 1);
      const fx = px - x0, fy = py - y0;
      const e00 = tile.elev[y0 * size + x0];
      const e10 = tile.elev[y0 * size + x1];
      const e01 = tile.elev[y1 * size + x0];
      const e11 = tile.elev[y1 * size + x1];
      data[r * width + c] = e00 * (1 - fx) * (1 - fy) + e10 * fx * (1 - fy) + e01 * (1 - fx) * fy + e11 * fx * fy;
      validCount++;
    }
  }
  const validRate = validCount / (width * height);
  if (validRate < 0.5) {
    logger.warn('dem', `${sourceName} 有效覆盖仅${(validRate * 100).toFixed(0)}%，尝试下一数据源`);
    return null;
  }
  // 缺瓦片区域用平均值填充，保证渲染不中断
  const filled = validRate < 1 ? new Float32Array(fillNaNWithAverage(Array.from(data))) : data;

  const tileGroundRes = 156543.03 * Math.cos(midLat * Math.PI / 180) / Math.pow(2, zoom);
  const finalRes = Math.round(Math.max(actualResolution, tileGroundRes));
  const resolutionDegraded = finalRes > initialResolution;
  const metadata: DEMMetadata = {
    source: sourceName,
    actualResolution: finalRes,
    validRate,
    degraded: validRate < 0.9,
    warning: validRate < 1 ? `部分瓦片获取失败，${((1 - validRate) * 100).toFixed(0)}%区域使用平均值填充` : undefined,
    degradationFactor: resolutionDegraded ? finalRes / initialResolution : undefined,
    degradationReason: resolutionDegraded ? `瓦片地面分辨率限制，分辨率从${initialResolution}m扩大至${finalRes}m` : undefined,
  };
  onProgress?.(95, `${SOURCE_DISPLAY_NAMES[sourceName] || sourceName} 高程数据就绪（${width}×${height}）`);
  return { width, height, data: filled, bbox, resolution: finalRes, metadata };
}

/** 从 Terrarium 高程瓦片构建 DEM 网格（export 供单测；z15 ≈ 4m@40°N） */
export function fetchFromTerrarium(
  bbox: [number, number, number, number],
  resolution: number,
  maxGrid: number = MAX_GRID,
  onProgress?: (percent: number, message: string) => void,
): Promise<DEMGrid | null> {
  // 运行时路由：本地可直接访问 AWS S3 → 直连；否则服务端代理（用户需求）；
  // 探测结果缓存 10min（network_router），探测状态变化后新 fetch 自动切换。
  // B3760：代理前缀是**站内相对路径**（`/api/tiles/terrarium/…`），服务端跑引擎时必须绝对化，
  // 否则 `fetch('/api/tiles/terrarium/…')` 立即抛错 → terrarium 源 36ms 就返回 null
  // （实测源结果行：`terrarium=null@36ms`），几十个瓦片请求一个都没发出去。
  const prefixRaw = resolveTerrariumPrefix();
  const prefix = prefixRaw.startsWith('/') ? selfUrl(prefixRaw) : prefixRaw;
  return fetchFromTileSource(prefix, 'terrarium', TERRARIUM_MAX_ZOOM, bbox, resolution, maxGrid, onProgress);
}

/**
 * 从 Copernicus GLO-30 构建 DEM 网格（经本服务代理 /api/dem/copernicus）
 *
 * Copernicus DEM (GLO-30) 为 30m 全球 DSM、垂直精度 ±4m，以 Cloud-Optimized GeoTIFF
 * 公开于 AWS（桶无 CORS 头，浏览器直连被拦截），server/routes/dem_proxy.ts 在服务端
 * 按 bbox 读取窗口并重采样后以 JSON 返回本函数。
 * 代理不可用（如仅静态部署无 server）时返回 null，由源链降级到 Terrarium。
 */
export async function fetchFromCopernicusGl30(
  bbox: [number, number, number, number],
  resolution: number,
  maxGrid: number = MAX_GRID,
  onProgress?: (percent: number, message: string) => void,
): Promise<DEMGrid | null> {
  // B3760：**这条守卫让服务端永远拿不到 Copernicus**（历史遗留：当年只有浏览器跑引擎）。
  // 现在引擎在服务端也跑，且 `selfUrl()` 能把 `/api/dem/copernicus` 变成绝对回环地址
  // （B3755 已证明回环代理可用）——守卫条件改成"能不能拿到站内代理地址"，
  // 而不是"有没有 window"。实测后果：8.2s 后静默降级成**合成地形**（源结果行：
  // `copernicus-gl30=null@37ms`，37ms 正是这条守卫的即时返回）。
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const lngSpan = maxLng - minLng;
  const latSpan = maxLat - minLat;
  if (lngSpan <= 0 || latSpan <= 0) return null;
  const midLat = (minLat + maxLat) / 2;
  const metersPerDegLng = 111000 * Math.cos(midLat * Math.PI / 180);
  const metersPerDegLat = 111000;

  // 网格尺寸：目标每像素 ≈ resolution 米，超限则放大像素间距（与服务端 MAX_GRID_SIDE=256 兼容）
  const initialResolution = resolution;
  let actualResolution = resolution;
  let idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
  let idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);
  while (idealWidth > maxGrid || idealHeight > maxGrid) {
    actualResolution *= 1.5;
    idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
    idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);
  }
  const width = Math.min(maxGrid, Math.max(MIN_GRID, idealWidth));
  const height = Math.min(maxGrid, Math.max(MIN_GRID, idealHeight));

  onProgress?.(15, '正在获取 Copernicus GLO-30 高程数据（30m / ±4m）...');
  try {
    const params = new URLSearchParams({
      west: String(minLng), south: String(minLat), east: String(maxLng), north: String(maxLat),
      width: String(width), height: String(height),
    });
    const resp = await fetchDemProxyWithRetry(selfUrl(`/api/dem/copernicus?${params.toString()}`));
    if (!resp.ok) {
      logger.warn('dem', `Copernicus 代理 HTTP ${resp.status}，尝试下一数据源`);
      return null;
    }
    const j = await resp.json();
    if (!j.ok || !Array.isArray(j.elevations) || j.elevations.length !== width * height) {
      logger.warn('dem', 'Copernicus 代理返回数据格式异常，尝试下一数据源');
      return null;
    }
    // B3606：服务端 B3604 起会如实回报**瓦片覆盖率**（`coverage.complete=false` 表示部分瓦片取数失败）。
    // 客户端此前"只要长度对、有效点够"就照单全收，地形缺块会被当成完整地形去寻龙点穴。
    // 这里不阻断（缺块也可能可用），但必须在日志里留痕——前端日志会上报到服务端，形成可追踪证据。
    const cov = (j as {
      coverage?: {
        tilesOk?: number; tilesTotal?: number; failed?: number; complete?: boolean;
        timedOut?: number; failedRects?: number[][];
      };
    }).coverage;
    if (cov && cov.complete === false) {
      logger.warn('dem', `Copernicus 瓦片不完整：${cov.tilesOk ?? '?'}/${cov.tilesTotal ?? '?'} 成功，失败 ${cov.failed ?? '?'} 块（地形可能有缺块）`);
    }
    const validCount = j.elevations.filter((e: number) => !Number.isNaN(e)).length;
    const validRate = validCount / (width * height);
    if (validRate < 0.5) {
      logger.warn('dem', `Copernicus 有效覆盖仅${(validRate * 100).toFixed(0)}%，尝试下一数据源`);
      return null;
    }
    // B3777：缺块 = **我们没取到**，不是"源里没有" —— 必须作为结构化信息带到报告里
    const partialCoverage = cov && cov.complete === false
      ? {
        tilesOk: Number(cov.tilesOk ?? 0),
        tilesTotal: Number(cov.tilesTotal ?? 0),
        failed: Number(cov.failed ?? (Number(cov.tilesTotal ?? 0) - Number(cov.tilesOk ?? 0))),
        // B3788：缺块**位置**（归一化 [u0,v0,u1,v1]，v 从南算）——3D 要把它画出来，
        // 否则用户看到的是"地形有洞"却不知道洞在哪，也没法判断龙脉断线是不是缺块造成的。
        ...(typeof cov.timedOut === 'number' ? { timedOut: cov.timedOut } : {}),
        ...(Array.isArray(cov.failedRects) ? { failedRects: cov.failedRects as number[][] } : {}),
      }
      : undefined;
    /**
     * B4417 —— **"只拿到 overview 粗层"不算成功**（换用下一数据源，通常是 terrarium）。
     *
     * 现场（B4416 实测）：冷启动 `readRasters` 超时后服务端改读 COG 内建概览层，
     * 返回 `degraded:true, resolution:215` —— 那是**215m** 的粗层，
     * 而链上下一条 terrarium 是**几十米级**。继续用它 = 拿更差的数据冒充成功，
     * 会直接拉低寻龙/水系/龙脉精度。
     *
     * 注意与"网格上限导致的分辨率缩放"区分：后者是**诚实换算**（数据本身仍是全分辨率读取），
     * 服务端只在 overview 兜底时才带 `overviewFallback:true`。可用 `DEM_ALLOW_OVERVIEW=1` 放行（诊断用）。
     */
    /**
     * B5040 —— **动态 key 在客户端构建里读不到**（B5038 的同族，本轮实测确认）：
     * `viteEnvValue('VITE_DEM_ALLOW_OVERVIEW')` 依赖 `import.meta.env['KEY']`（动态下标），
     * 而 Vite 只把**静态引用**的环境变量内联进产物 —— 实测 dist 里 `VITE_DEM_ALLOW_OVERVIEW":`
     * **一个 chunk 都没有** ⇒ 这个环境开关**从来就是恒 false**（文档写着"可用它放行"）。
     * 改成字面量成员访问；`try/catch` 仍兜住"服务端 bundle 里 import.meta.env 是 undefined"（B3758）。
     */
    const allowOverview = (() => {
      try { return import.meta.env?.VITE_DEM_ALLOW_OVERVIEW === '1'; } catch { return false; }
    })();
    if (j.overviewFallback === true && !allowOverview) {
      logger.warn('dem', `Copernicus 只拿到概览层（${j.resolution}m）——不当作成功，改用下一数据源`);
      return null;
    }
    const data = new Float32Array(j.elevations as number[]);
    const resolutionDegraded = j.resolution > initialResolution;
    const metadata: DEMMetadata = {
      source: 'copernicus-gl30',
      actualResolution: j.resolution,
      validRate,
      degraded: validRate < 0.9 || !!partialCoverage,
      ...(partialCoverage ? { partialCoverage } : {}),
      // 措辞分两种：**上游没给我们**（缺块）优先，其次才是"源里确实没有"（海洋/极区）
      warning: partialCoverage
        ? `上游瓦片缺块 ${partialCoverage.tilesOk}/${partialCoverage.tilesTotal}${partialCoverage.timedOut ? `（其中预算超时跳过 ${partialCoverage.timedOut} 块）` : ''}（${((1 - validRate) * 100).toFixed(0)}% 网格无高程）——地形可能有空洞，龙脉/水系可能断线`
        : (validRate < 1 ? `${((1 - validRate) * 100).toFixed(0)}%区域为无数据（海洋/极区）` : undefined),
      degradationFactor: resolutionDegraded ? j.resolution / initialResolution : undefined,
      degradationReason: resolutionDegraded ? `网格尺寸超过最大限制(${maxGrid})，分辨率从${initialResolution}m扩大至${j.resolution}m` : undefined,
    };
    onProgress?.(95, `Copernicus GLO-30 高程数据就绪（${width}×${height}）`);
    return { width, height, data, bbox, resolution: j.resolution, metadata };
  } catch (e) {
    logger.warn('dem', 'Copernicus 代理请求异常，尝试下一数据源:', e);
    return null;
  }
}

/**
 * 直接调用 OpenTopoData SRTM 30m API 构建 DEM 网格（备选数据源）
 *
 * URL: https://api.opentopodata.org/v1/srtm30m?locations=LAT,LNG|LAT,LNG|...
 * 返回: {"results": [{"elevation": ..., "location": {...}}], "status": "OK"}
 * 数据源: SRTM 30m (30m 分辩率)
 * 免费，无需 API Key，支持 CORS
 */
async function fetchFromOpenTopoData(
  bbox: [number, number, number, number],
  resolution: number,
  maxGrid: number = MAX_GRID,
  onProgress?: (percent: number, message: string) => void,
  datasetUrl?: string,
): Promise<DEMGrid | null> {
  const url = datasetUrl ?? OPENTOPODATA_URL;
  const [minLng, minLat, maxLng, maxLat] = bbox;

  // 探测请求：先发单点请求测试数据源可用性，被限流则直接跳过
  const probeLat = (minLat + maxLat) / 2;
  const probeLng = (minLng + maxLng) / 2;
  if (!(await probeDEMSource(url, 'GET', probeLat, probeLng, 'OpenTopoData'))) {
    return null;
  }

  // 根据 bbox 范围和分辨率动态计算合理网格尺寸
  const lngSpan = maxLng - minLng;
  const latSpan = maxLat - minLat;
  const metersPerDegLng = 111000 * Math.cos((minLat + maxLat) / 2 * Math.PI / 180);
  const metersPerDegLat = 111000;

  // 目标：每个像素约等于 resolution 米
  const initialResolution = resolution;
  let actualResolution = resolution;
  let idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
  let idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);

  // 如果理想网格超过 maxGrid，增大像素间距（降低分辨率）而非缩小范围
  while (idealWidth > maxGrid || idealHeight > maxGrid) {
    actualResolution *= 1.5;
    idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
    idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);
  }

  const width = Math.min(maxGrid, Math.max(MIN_GRID, idealWidth));
  const height = Math.min(maxGrid, Math.max(MIN_GRID, idealHeight));
  const totalPoints = width * height;

  logger.info("dem", `网格 ${width}×${height}，实际分辨率${Math.round(actualResolution)}m（请求${initialResolution}m），总点${totalPoints}，批次${Math.ceil(totalPoints / OPEN_TOPO_BATCH_SIZE)}`);

  // 更新 resolution 为实际值，以便下游算法正确使用
  resolution = Math.round(actualResolution);

  // 记录分辨率是否因网格限制而被降级
  const resolutionDegraded = actualResolution > initialResolution;
  const degradationFactor = resolutionDegraded ? actualResolution / initialResolution : undefined;
  const degradationReason = resolutionDegraded
    ? `网格尺寸超过最大限制(${maxGrid})，分辨率从${initialResolution}m扩大至${Math.round(actualResolution)}m`
    : undefined;

  // 构建纬度和经度数组（Open-Meteo 要求 lat/lng 分开传）
  const allLats: number[] = [];
  const allLngs: number[] = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      allLats.push(maxLat - (r / (height - 1)) * latSpan);
      allLngs.push(minLng + (c / (width - 1)) * lngSpan);
    }
  }

  onProgress?.(15, `正在获取 ${totalPoints} 个高程点（${width}×${height}）...`);

  // 分批请求（OpenTopoData 使用 locations=LAT,LNG|LAT,LNG 格式）
  const allElevations: number[] = [];
  const totalBatches = Math.ceil(allLats.length / OPEN_TOPO_BATCH_SIZE);
  let consecutive429 = 0;
  let rateLimited = false;

  for (let i = 0; i < allLats.length; i += OPEN_TOPO_BATCH_SIZE) {
    // 连续限流达到阈值：立即降级，用 NaN 填充剩余批次并跳出循环
    if (rateLimited) {
      allElevations.push(...new Array(OPEN_TOPO_BATCH_SIZE).fill(NaN));
      continue;
    }

    const batchLats = allLats.slice(i, i + OPEN_TOPO_BATCH_SIZE);
    const batchLngs = allLngs.slice(i, i + OPEN_TOPO_BATCH_SIZE);
    const batchNum = Math.floor(i / OPEN_TOPO_BATCH_SIZE) + 1;
    // OpenTopoData 格式：locations=LAT1,LNG1|LAT2,LNG2|...
    const locationsParam = batchLats.map((lat, j) => `${lat},${batchLngs[j]}`).join('|');
    const fullUrl = `${url}?locations=${locationsParam}`;

    let retries = MAX_RETRIES;
    let delay = OPEN_TOPO_BATCH_DELAY;

    while (retries > 0) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        const resp = await fetch(fullUrl, { signal: controller.signal });
        clearTimeout(timeoutId);

        // 429 限流 — 指数退避重试
        if (resp.status === 429) {
          retries--;
          delay = delay * 2; // 3s → 6s → 12s
          consecutive429++;
          logger.warn("dem", `批次 ${batchNum}/${totalBatches} 限流，${delay / 1000}秒后重试（剩余${retries}次，连续${consecutive429}/${MAX_CONSECUTIVE_429}）`);
          // 连续限流达到阈值：立即降级
          if (consecutive429 >= MAX_CONSECUTIVE_429) {
            logger.warn("dem", `OpenTopoData 连续 ${consecutive429} 次限流，立即降级返回已获取数据`);
            rateLimited = true;
            allElevations.push(...new Array(batchLats.length).fill(NaN));
            break;
          }
          if (retries > 0) {
            await new Promise(r => setTimeout(r, delay));
            continue;
          }
          // 重试耗尽，NaN 填充并跳出
          logger.warn("dem", `批次 ${batchNum} 最终失败，稍后用平均值降级填充`);
          allElevations.push(...new Array(batchLats.length).fill(NaN));
          break;
        }

        if (!resp.ok) {
          logger.warn("dem", `OpenTopoData 批次 ${batchNum}/${totalBatches} 失败: ${resp.status}`);
          allElevations.push(...new Array(batchLats.length).fill(NaN));
          break;
        }

        const json: OpenTopoDataResponse = await resp.json();
        const batchElevations = (json.results || []).map(r => r.elevation ?? NaN);
        allElevations.push(...batchElevations);
        consecutive429 = 0; // 请求成功，重置连续限流计数

        // 更新进度（15% → 90%）
        const progress = 15 + Math.round((batchNum / totalBatches) * 75);
        onProgress?.(progress, `高程数据: ${allElevations.length}/${totalPoints} 点`);

        // 批次间限速（最后一批不等待）
        if (i + OPEN_TOPO_BATCH_SIZE < allLats.length) {
          await new Promise(r => setTimeout(r, OPEN_TOPO_BATCH_DELAY));
        }
        break; // 成功，跳出重试循环
      } catch (err) {
        clearTimeout(timeoutId);
        retries--;
        if (retries > 0) {
          delay = delay * 2;
          logger.warn("dem", `批次 ${batchNum} 异常，${delay / 1000}秒后重试（剩余${retries}次）:`, err);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }
        logger.warn("dem", `批次 ${batchNum} 最终异常，稍后用平均值降级填充:`, err);
        allElevations.push(...new Array(batchLats.length).fill(NaN));
        break;
      }
    }
  }

  onProgress?.(95, `已获取 ${allElevations.length} 个高程点`);

  // 限流时：已获取有效数据达保留阈值则降级保留返回，否则返回 null 让调用方切换下一数据源
  if (rateLimited) {
    const gotCount = allElevations.filter(e => !isNaN(e) && e !== null).length;
    const gotRate = allElevations.length > 0 ? gotCount / allElevations.length : 0;
    if (gotRate < RATE_LIMIT_KEEP_RATIO) {
      logger.warn('dem', `OpenTopoData 限流且有效数据仅${(gotRate * 100).toFixed(0)}%，返回 null 让调用方切换数据源`);
      return null;
    }
    logger.warn('dem', `OpenTopoData 限流，保留已获取的 ${(gotRate * 100).toFixed(0)}% 数据降级返回`);
  }

  // 检查有效数据比例；低于 70% 标记为低质量，但不再静默降级到合成 DEM
  const validCount = allElevations.filter(e => !isNaN(e) && e !== null).length;
  const validRate = allElevations.length > 0 ? validCount / allElevations.length : 0;

  // 完全无有效数据时返回 null，让调用方尝试下一个真实数据源
  if (validCount === 0) {
    logger.warn("dem", "OpenTopoData 无有效高程数据，尝试下一数据源");
    return null;
  }

  const warnings: string[] = [];
  if (rateLimited) {
    warnings.push(`数据源限流，部分区域使用平均值填充`);
  }
  if (validRate < 0.7) {
    warnings.push(`有效高程数据比例仅${(validRate * 100).toFixed(1)}%，低于70%质量阈值`);
  }
  if (resolutionDegraded) {
    warnings.push(degradationReason!);
  }

  const metadata: DEMMetadata = {
    source: 'opentopo-srtm30',
    actualResolution: resolution,
    validRate,
    degraded: validRate < 0.7 || resolutionDegraded || rateLimited,
    warning: warnings.length > 0 ? warnings.join('；') : undefined,
    degradationFactor,
    degradationReason,
  };

  // 用平均值填充 NaN，确保地图能正常渲染
  const filledElevations = fillNaNWithAverage(allElevations);
  return {
    width,
    height,
    data: new Float32Array(filledElevations),
    bbox,
    resolution,
    metadata,
  };
}

// ═══════════════════════════════════════════
// 首选数据源：Open-Meteo Elevation API（POST，更稳定）
// ═══════════════════════════════════════════

/**
 * 调用 Open-Meteo Elevation API（首选数据源）
 *
 * URL: https://api.open-meteo.com/v1/elevation
 * 方法: POST（支持大批量坐标，更稳定）
 * Body: { latitude: [...], longitude: [...] }
 * 返回: {"elevation": [123, 456, ...]}
 * 无 API Key，支持 CORS，每次最多 100 个点
 */
/**
 * B4390 —— **高程降级文案的唯一组装点**（纯函数，可单测）。
 *
 * 为什么抽出来：`fetchFromOpenMeteo` 内部要跑几十个逐点批次（批间有延迟），
 * 在测试里根本走不到"组装 warning"那一步（8s 源超时先到 ⇒ 直接合成地形）。
 * 而**文案优先顺序**（近似 > 旧缓存 > 比例 > 分辨率）恰恰是最容易写错的部分。
 */
export function buildDemWarningList(input: {
  validRate: number;
  resolutionDegraded: boolean;
  degradationReason?: string | null;
  staleServed: boolean;
  staleAgeMsMax: number;
  approxServed: boolean;
  approxDistanceMax: number;
}): string[] {
  const w: string[] = [];
  if (input.validRate < 0.7) {
    w.push(`有效高程数据比例仅${(input.validRate * 100).toFixed(1)}%，低于70%质量阈值`);
  }
  if (input.resolutionDegraded) {
    w.push(input.degradationReason || '分辨率已降级');
  }
  if (input.approxServed) {
    // B4389：用的是**最近邻**缓存点（不是这块地自己的值）—— 距离与年龄都要说
    w.push(`高程按 ${Math.round(input.approxDistanceMax)}m 内最近缓存点近似（缓存约 ${Math.round(input.staleAgeMsMax / 60000)} 分钟前，上游两源本次均不可用）`);
  } else if (input.staleServed) {
    // B4381：真实源都失败、用的是旧缓存 —— 必须明说（含陈旧时长）
    w.push(`高程来自 ${Math.round(input.staleAgeMsMax / 60000)} 分钟前的缓存（上游两源本次均不可用）`);
  }
  return w;
}

async function fetchFromOpenMeteo(
  bbox: [number, number, number, number],
  resolution: number,
  maxGrid: number = MAX_GRID,
  onProgress?: (percent: number, message: string) => void,
): Promise<DEMGrid | null> {
  const [minLng, minLat, maxLng, maxLat] = bbox;

  // 探测请求：先发单点请求测试数据源可用性，被限流则直接跳过
  const probeLat = (minLat + maxLat) / 2;
  const probeLng = (minLng + maxLng) / 2;
  if (!(await probeDEMSource(OPEN_METEO_URL, 'POST', probeLat, probeLng, 'OpenMeteo'))) {
    return null;
  }

  const lngSpan = maxLng - minLng;
  const latSpan = maxLat - minLat;
  const metersPerDegLng = 111000 * Math.cos((minLat + maxLat) / 2 * Math.PI / 180);
  const metersPerDegLat = 111000;

  const initialResolution = resolution;
  let actualResolution = resolution;
  let idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
  let idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);

  while (idealWidth > maxGrid || idealHeight > maxGrid) {
    actualResolution *= 1.5;
    idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
    idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);
  }

  const width = Math.min(maxGrid, Math.max(MIN_GRID, idealWidth));
  const height = Math.min(maxGrid, Math.max(MIN_GRID, idealHeight));
  const totalPoints = width * height;

  logger.info("dem", `OpenMeteo 网格 ${width}×${height}，实际分辨率${Math.round(actualResolution)}m（请求${initialResolution}m），总点${totalPoints}`);

  resolution = Math.round(actualResolution);

  const resolutionDegraded = actualResolution > initialResolution;
  const degradationFactor = resolutionDegraded ? actualResolution / initialResolution : undefined;
  const degradationReason = resolutionDegraded
    ? `网格尺寸超过最大限制(${maxGrid})，分辨率从${initialResolution}m扩大至${Math.round(actualResolution)}m`
    : undefined;

  const allLats: number[] = [];
  const allLngs: number[] = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      allLats.push(maxLat - (r / (height - 1)) * latSpan);
      allLngs.push(minLng + (c / (width - 1)) * lngSpan);
    }
  }

  onProgress?.(15, `正在获取 ${totalPoints} 个高程点（Open-Meteo）...`);

  const allElevations: number[] = [];
  const totalBatches = Math.ceil(allLats.length / OPEN_METEO_BATCH_SIZE);
  let consecutive429 = 0;
  let consecutive5xx = 0;
  let rateLimited = false;
  // R1 修复：连续 5xx 达到阈值后整体放弃该数据源（原实现只 break 内层重试循环，
  // 外层 for 仍逐批跑完 55-74 批，每批 1s 间隔拖 1-2 分钟——“立即降级”名存实亡）
  let giveUp5xx = false;
  // B4381：服务端 serve-stale（B4380）一旦被用到，必须在 metadata.warning 里说出来
  let staleServed = false;
  let approxServed = false;
  let approxDistanceMax = 0;
  let staleAgeMsMax = 0;

  for (let i = 0; i < allLats.length; i += OPEN_METEO_BATCH_SIZE) {
    // 连续限流达到阈值：立即降级，用 NaN 填充剩余批次并跳出循环
    if (rateLimited) {
      allElevations.push(...new Array(OPEN_METEO_BATCH_SIZE).fill(NaN));
      continue;
    }
    // 连续 5xx 达到阈值：同样用 NaN 填充剩余全部批次（不再逐个发请求拖时）
    if (giveUp5xx) {
      allElevations.push(...new Array(OPEN_METEO_BATCH_SIZE).fill(NaN));
      continue;
    }

    const batchLats = allLats.slice(i, i + OPEN_METEO_BATCH_SIZE);
    const batchLngs = allLngs.slice(i, i + OPEN_METEO_BATCH_SIZE);
    const batchNum = Math.floor(i / OPEN_METEO_BATCH_SIZE) + 1;

    let retries = MAX_RETRIES;
    let delay = RETRY_BASE_DELAY;
    let batchSuccess = false;

    while (retries > 0) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        // Open-Meteo 支持 POST（更稳定，避免 URL 过长）
        const resp = await fetch(OPEN_METEO_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ latitude: batchLats, longitude: batchLngs }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        // 429 限流 — 指数退避重试
        if (resp.status === 429) {
          retries--;
          delay = delay * 2;
          consecutive429++;
          logger.warn("dem", `OpenMeteo 批次 ${batchNum}/${totalBatches} 限流，${delay / 1000}秒后重试（剩余${retries}次，连续${consecutive429}/${MAX_CONSECUTIVE_429}）`);
          // 连续限流达到阈值：立即降级
          if (consecutive429 >= MAX_CONSECUTIVE_429) {
            logger.warn("dem", `OpenMeteo 连续 ${consecutive429} 次限流，立即降级返回已获取数据`);
            rateLimited = true;
            allElevations.push(...new Array(batchLats.length).fill(NaN));
            break;
          }
          if (retries > 0) {
            await new Promise(r => setTimeout(r, delay));
            continue;
          }
          logger.warn("dem", `OpenMeteo 批次 ${batchNum} 限流重试耗尽，稍后用平均值降级填充`);
          allElevations.push(...new Array(batchLats.length).fill(NaN));
          break;
        }

        if (!resp.ok) {
          retries--;
          // R1 连续 5xx（服务端故障）达到阈值：立即整体降级，剩余批次全部 NaN 填充
          consecutive5xx++;
          if (resp.status >= 500 && consecutive5xx >= MAX_CONSECUTIVE_5XX) {
            logger.warn("dem", `OpenMeteo 连续 ${consecutive5xx} 次 5xx 服务端故障，整体放弃该数据源，剩余 ${Math.ceil((allLats.length - i) / OPEN_METEO_BATCH_SIZE)} 批填充无效值`);
            giveUp5xx = true;
            allElevations.push(...new Array(batchLats.length).fill(NaN));
            break;
          }
          if (retries > 0) {
            logger.warn("dem", `OpenMeteo 批次 ${batchNum}/${totalBatches} HTTP ${resp.status}，${delay / 1000}秒后重试（剩余${retries}次）`);
            await new Promise(r => setTimeout(r, delay));
            delay = delay * 2;
            continue;
          }
          logger.warn("dem", `OpenMeteo 批次 ${batchNum}/${totalBatches} 最终失败: ${resp.status}`);
          allElevations.push(...new Array(batchLats.length).fill(NaN));
          break;
        }

        // 请求成功，重置连续限流/5xx 计数
        consecutive429 = 0;
        consecutive5xx = 0;

        const json: OpenMeteoElevationResponse & { stale?: boolean; staleAgeMs?: number; source?: string; degradedReason?: string; degraded?: boolean; approx?: boolean; nearestDistanceM?: number } = await resp.json();
        /**
         * B4381 —— **服务端 serve-stale 必须传到用户眼前**。
         * B4380 让"两源皆败"回退到过期缓存（`stale:true / staleAgeMs`），但客户端此前只读 `elevation`，
         * 于是"用的是 6 小时前的高程"这件事**完全静默**。这里把它记进批次级标记，最后由 metadata.warning 透出。
         */
        if (json?.stale === true) {
          staleServed = true;
          staleAgeMsMax = Math.max(staleAgeMsMax, Number(json.staleAgeMs) || 0);
        }
        /**
         * B4389 —— 服务端在"两源皆败"时还可能返回 **最近邻旧值**（`approx:true` + `nearestDistanceM`）。
         * 高程是缓变地学量，300m 内旧值通常只差几米~几十米；但**偏移必须说出来**，
         * 否则用户会把"隔壁点的高程"当成这块地的实测值。
         */
        if (json?.approx === true) {
          approxServed = true;
          approxDistanceMax = Math.max(approxDistanceMax, Number(json.nearestDistanceM) || 0);
          staleAgeMsMax = Math.max(staleAgeMsMax, Number(json.staleAgeMs) || 0);
        }
        const batchElevations = (json.elevation || []).map(e => (typeof e === 'number' ? e : NaN));
        // 补齐长度
        while (batchElevations.length < batchLats.length) batchElevations.push(NaN);
        allElevations.push(...batchElevations.slice(0, batchLats.length));
        batchSuccess = true;

        const progress = 15 + Math.round((batchNum / totalBatches) * 75);
        onProgress?.(progress, `高程数据: ${allElevations.length}/${totalPoints} 点`);

        // 批次间隔（最后一批不等待）
        if (i + OPEN_METEO_BATCH_SIZE < allLats.length) {
          await new Promise(r => setTimeout(r, OPEN_METEO_BATCH_DELAY));
        }
        break; // 成功，跳出重试循环
      } catch (err) {
        clearTimeout(timeoutId);
        retries--;
        if (retries > 0) {
          delay = delay * 2;
          logger.warn("dem", `OpenMeteo 批次 ${batchNum} 异常，${delay / 1000}秒后重试（剩余${retries}次）:`, err);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }
        logger.warn("dem", `OpenMeteo 批次 ${batchNum} 最终异常，稍后用平均值降级填充:`, err);
        allElevations.push(...new Array(batchLats.length).fill(NaN));
        break;
      }
    }

    // 如果本批次彻底失败（稍后用平均值降级填充），继续下一批而非整体放弃
    if (!batchSuccess && !rateLimited) {
      logger.warn("dem", `OpenMeteo 批次 ${batchNum} 失败，继续下一批次`);
    }
  }

  onProgress?.(95, `已获取 ${allElevations.length} 个高程点`);

  const validCount = allElevations.filter(e => !isNaN(e) && e !== null).length;
  const validRate = allElevations.length > 0 ? validCount / allElevations.length : 0;

  // 完全无有效数据时返回 null，让调用方尝试下一数据源
  if (validCount === 0) {
    logger.warn("dem", "OpenMeteo 无有效高程数据");
    return null;
  }

  const warnings: string[] = [];
  if (rateLimited) warnings.push(`标准DEM被限流，仅获取到${validCount}/${totalPoints}个有效点（${(validRate * 100).toFixed(0)}%），已降级使用部分数据`);
  warnings.push(...buildDemWarningList({
    validRate, resolutionDegraded, degradationReason,
    staleServed, staleAgeMsMax, approxServed, approxDistanceMax,
  }));
const metadata: DEMMetadata = {
    source: 'open-meteo',
    actualResolution: resolution,
    validRate,
    degraded: validRate < 0.7 || resolutionDegraded || rateLimited || staleServed || approxServed,
    warning: warnings.length > 0 ? warnings.join('；') : undefined,
    degradationFactor,
    degradationReason,
  };

  // 限流时：已获取有效数据达保留阈值则降级保留返回（NaN 区域稍后平均值填充），否则切换下一源
  if (rateLimited && validRate < RATE_LIMIT_KEEP_RATIO) {
    logger.warn('dem', `OpenMeteo 限流且有效数据仅${(validRate * 100).toFixed(0)}%，返回 null 让调用方切换数据源`);
    return null;
  }
  if (rateLimited) {
    logger.warn('dem', `OpenMeteo 限流，保留已获取的 ${(validRate * 100).toFixed(0)}% 数据降级返回`);
  }

  // 用平均值填充 NaN，确保地图能正常渲染
  const filledElevations = fillNaNWithAverage(allElevations);
  return {
    width,
    height,
    data: new Float32Array(filledElevations),
    bbox,
    resolution,
    metadata,
  };
}

// ═══════════════════════════════════════════
// 备用数据源：Mapzen/Nextzen（通过 OpenTopoData）
// ═══════════════════════════════════════════

/**
 * 调用 OpenTopoData 的 Mapzen/Nextzen DEM 端点（全球覆盖，约 30m 分辨率）
 * URL: https://api.opentopodata.org/v1/mapzen?locations=LAT,LNG|...
 */
async function fetchFromMapzen(
  bbox: [number, number, number, number],
  resolution: number,
  maxGrid: number = MAX_GRID,
  onProgress?: (percent: number, message: string) => void,
): Promise<DEMGrid | null> {
  const [minLng, minLat, maxLng, maxLat] = bbox;

  // 探测请求：先发单点请求测试数据源可用性，被限流则直接跳过
  const probeLat = (minLat + maxLat) / 2;
  const probeLng = (minLng + maxLng) / 2;
  if (!(await probeDEMSource(MAPZEN_DEM_URL, 'GET', probeLat, probeLng, 'Mapzen'))) {
    return null;
  }
  const lngSpan = maxLng - minLng;
  const latSpan = maxLat - minLat;
  const metersPerDegLng = 111000 * Math.cos((minLat + maxLat) / 2 * Math.PI / 180);
  const metersPerDegLat = 111000;

  const initialResolution = resolution;
  let actualResolution = resolution;
  let idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
  let idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);

  while (idealWidth > maxGrid || idealHeight > maxGrid) {
    actualResolution *= 1.5;
    idealWidth = Math.round(lngSpan * metersPerDegLng / actualResolution);
    idealHeight = Math.round(latSpan * metersPerDegLat / actualResolution);
  }

  const width = Math.min(maxGrid, Math.max(MIN_GRID, idealWidth));
  const height = Math.min(maxGrid, Math.max(MIN_GRID, idealHeight));
  const totalPoints = width * height;

  logger.info('dem', `Mapzen 网格 ${width}×${height}，实际分辨率${Math.round(actualResolution)}m，总点${totalPoints}`);
  resolution = Math.round(actualResolution);

  const resolutionDegraded = actualResolution > initialResolution;
  const degradationFactor = resolutionDegraded ? actualResolution / initialResolution : undefined;

  const allLats: number[] = [];
  const allLngs: number[] = [];
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      allLats.push(maxLat - (r / (height - 1)) * latSpan);
      allLngs.push(minLng + (c / (width - 1)) * lngSpan);
    }
  }

  onProgress?.(15, `正在获取 ${totalPoints} 个高程点（Mapzen）...`);

  const allElevations: number[] = [];
  const totalBatches = Math.ceil(allLats.length / OPEN_TOPO_BATCH_SIZE);
  let consecutive429 = 0;
  let rateLimited = false;

  for (let i = 0; i < allLats.length; i += OPEN_TOPO_BATCH_SIZE) {
    // 连续限流达到阈值：立即降级，用 NaN 填充剩余批次并跳出循环
    if (rateLimited) {
      allElevations.push(...new Array(OPEN_TOPO_BATCH_SIZE).fill(NaN));
      continue;
    }

    const batchLats = allLats.slice(i, i + OPEN_TOPO_BATCH_SIZE);
    const batchLngs = allLngs.slice(i, i + OPEN_TOPO_BATCH_SIZE);
    const batchNum = Math.floor(i / OPEN_TOPO_BATCH_SIZE) + 1;
    const locationsParam = batchLats.map((lat, j) => `${lat},${batchLngs[j]}`).join('|');
    const url = `${MAPZEN_DEM_URL}?locations=${locationsParam}`;

    let retries = MAX_RETRIES;
    let delay = OPEN_TOPO_BATCH_DELAY;

    while (retries > 0) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000);
      try {
        const resp = await fetch(url, { signal: controller.signal });
        clearTimeout(timeoutId);

        if (resp.status === 429) {
          retries--;
          delay = delay * 2;
          consecutive429++;
          logger.warn('dem', `Mapzen 批次 ${batchNum}/${totalBatches} 限流，${delay / 1000}秒后重试（剩余${retries}次，连续${consecutive429}/${MAX_CONSECUTIVE_429}）`);
          if (consecutive429 >= MAX_CONSECUTIVE_429) {
            logger.warn('dem', `Mapzen 连续 ${consecutive429} 次限流，立即降级返回已获取数据`);
            rateLimited = true;
            allElevations.push(...new Array(batchLats.length).fill(NaN));
            break;
          }
          if (retries > 0) { await new Promise(r => setTimeout(r, delay)); continue; }
          allElevations.push(...new Array(batchLats.length).fill(NaN));
          break;
        }
        if (!resp.ok) {
          allElevations.push(...new Array(batchLats.length).fill(NaN));
          break;
        }

        const json: OpenTopoDataResponse = await resp.json();
        const batchElevations = (json.results || []).map(r => r.elevation ?? NaN);
        allElevations.push(...batchElevations);
        consecutive429 = 0; // 请求成功，重置连续限流计数

        const prog = 15 + Math.round((batchNum / totalBatches) * 75);
        onProgress?.(prog, `Mapzen高程: ${allElevations.length}/${totalPoints} 点`);

        if (i + OPEN_TOPO_BATCH_SIZE < allLats.length) {
          await new Promise(r => setTimeout(r, OPEN_TOPO_BATCH_DELAY));
        }
        break;
      } catch {
        clearTimeout(timeoutId);
        retries--;
        if (retries > 0) { delay = delay * 2; await new Promise(r => setTimeout(r, delay)); continue; }
        allElevations.push(...new Array(batchLats.length).fill(NaN));
        break;
      }
    }
  }

  const validCount = allElevations.filter(e => !isNaN(e) && e !== null).length;
  const validRate = allElevations.length > 0 ? validCount / allElevations.length : 0;

  if (validCount === 0) {
    logger.warn('dem', 'Mapzen 无有效高程数据');
    return null;
  }

  const warnings: string[] = [];
  if (rateLimited) warnings.push(`Mapzen DEM被限流，仅获取到${validCount}/${totalPoints}个有效点（${(validRate * 100).toFixed(0)}%），已降级使用部分数据`);
  if (validRate < 0.7) warnings.push(`有效数据仅${(validRate * 100).toFixed(1)}%`);
  if (resolutionDegraded) warnings.push(`分辨率降级至${Math.round(actualResolution)}m`);

  const metadata: DEMMetadata = {
    source: 'open-topo-data-mapzen',
    actualResolution: resolution,
    validRate,
    degraded: validRate < 0.7 || resolutionDegraded || rateLimited,
    warning: warnings.length > 0 ? warnings.join('；') : undefined,
    degradationFactor,
  };

  // 限流时返回 null，让调用方切换数据源或使用合成数据（跨数据源快速切换）
  if (rateLimited) {
    logger.warn('dem', `Mapzen 限流，返回 null 让调用方切换数据源`);
    return null;
  }

  // 用平均值填充 NaN，确保地图能正常渲染
  const filledElevations = fillNaNWithAverage(allElevations);
  return { width, height, data: new Float32Array(filledElevations), bbox, resolution, metadata };
}

// ═══════════════════════════════════════════
// 缓存写入
// ═══════════════════════════════════════════

async function cacheResult(key: string, dem: DEMGrid): Promise<void> {
  // 内存缓存
  if (MEMORY_CACHE.size >= MAX_MEMORY_CACHE) {
    const oldestKey = MEMORY_CACHE.keys().next().value;
    if (oldestKey) MEMORY_CACHE.delete(oldestKey);
  }
  MEMORY_CACHE.set(key, { data: dem, timestamp: Date.now() });

  // IndexedDB 持久缓存（异步，不阻塞返回）
  demCache.set(key, dem).catch(() => {});
}

// ═══════════════════════════════════════════
// 导出工具函数
// ═══════════════════════════════════════════

/**
 * 清除所有 DEM 缓存（内存 + IndexedDB）。
 *
 * @unwired 已知未接线（B4829）：与 `clearDemCache` 同因（B3002 改走 `dem_cache_admin`），保留旧接口。
 */
export async function clearTerrainCache(): Promise<void> {
  MEMORY_CACHE.clear();
  await demCache.clear();
}

// ═══════════════════════════════════════════
// 全球河流矢量数据（内置 Mock GeoJSON）
// ═══════════════════════════════════════════

/**
 * 内置的全球主要河流 Mock GeoJSON 数据
 * 包含长江、黄河、珠江、恒河、尼罗河、亚马逊河等主干简化线段
 * 用于地形地图叠加河流图层，无需网络依赖
 */
const MOCK_RIVERS_GEOJSON: GeoJSON.FeatureCollection = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', properties: { name: '长江', name_en: 'Yangtze' }, geometry: { type: 'LineString', coordinates: [[91.0, 33.5], [94.0, 32.5], [97.0, 28.5], [100.0, 28.0], [104.0, 29.0], [106.5, 29.5], [108.0, 30.5], [110.5, 30.5], [112.5, 30.0], [114.5, 30.5], [116.5, 30.0], [118.5, 31.5], [121.5, 31.2]] }},
    { type: 'Feature', properties: { name: '黄河', name_en: 'Yellow River' }, geometry: { type: 'LineString', coordinates: [[96.0, 35.0], [98.0, 34.0], [100.0, 35.5], [103.0, 36.0], [106.0, 37.5], [108.0, 37.0], [110.0, 38.0], [111.0, 40.0], [112.0, 38.0], [114.0, 36.0], [116.0, 35.5], [118.0, 37.5]] }},
    { type: 'Feature', properties: { name: '珠江', name_en: 'Pearl River' }, geometry: { type: 'LineString', coordinates: [[100.0, 24.0], [103.0, 24.5], [106.0, 24.0], [108.0, 23.5], [110.0, 23.0], [112.0, 23.0], [113.5, 23.0], [114.0, 22.5]] }},
    { type: 'Feature', properties: { name: '湄公河', name_en: 'Mekong' }, geometry: { type: 'LineString', coordinates: [[96.0, 33.0], [98.0, 28.0], [99.0, 25.0], [100.5, 21.0], [102.0, 18.0], [104.0, 14.0], [105.5, 10.5]] }},
    { type: 'Feature', properties: { name: '恒河', name_en: 'Ganges' }, geometry: { type: 'LineString', coordinates: [[78.5, 31.0], [80.0, 27.0], [83.0, 25.5], [85.0, 25.0], [88.0, 24.0], [89.0, 23.5], [90.0, 23.0]] }},
    { type: 'Feature', properties: { name: '尼罗河', name_en: 'Nile' }, geometry: { type: 'LineString', coordinates: [[33.0, 0.5], [32.5, 5.0], [33.0, 9.0], [32.5, 14.0], [32.0, 18.0], [31.5, 24.0], [31.2, 28.0], [31.0, 31.0]] }},
    { type: 'Feature', properties: { name: '亚马逊河', name_en: 'Amazon' }, geometry: { type: 'LineString', coordinates: [[-73.5, -4.5], [-70.0, -4.0], [-65.0, -5.0], [-60.0, -3.5], [-55.0, -2.0], [-51.0, -1.0], [-48.0, -1.5]] }},
    { type: 'Feature', properties: { name: '密西西比河', name_en: 'Mississippi' }, geometry: { type: 'LineString', coordinates: [[-95.0, 47.0], [-93.0, 44.0], [-91.0, 41.0], [-90.0, 38.5], [-89.5, 36.0], [-91.0, 33.0], [-90.0, 30.0], [-89.5, 29.5]] }},
    { type: 'Feature', properties: { name: '黑龙江', name_en: 'Amur' }, geometry: { type: 'LineString', coordinates: [[109.0, 49.5], [113.0, 48.0], [119.0, 47.0], [124.0, 48.0], [129.0, 49.5], [133.0, 48.5], [137.0, 53.0]] }},
    { type: 'Feature', properties: { name: '松花江', name_en: 'Songhua' }, geometry: { type: 'LineString', coordinates: [[126.0, 43.5], [127.0, 44.5], [127.5, 46.0], [129.0, 47.0], [131.0, 47.5], [133.0, 48.0]] }},
    { type: 'Feature', properties: { name: '淮河', name_en: 'Huai River' }, geometry: { type: 'LineString', coordinates: [[113.0, 32.5], [115.0, 33.0], [116.5, 33.5], [118.0, 33.0], [119.5, 33.5]] }},
    { type: 'Feature', properties: { name: '汉江', name_en: 'Han River' }, geometry: { type: 'LineString', coordinates: [[106.5, 33.5], [108.0, 33.0], [110.0, 32.5], [112.0, 31.5], [114.0, 30.5]] }},
  ],
};

/**
 * 获取全球河流矢量数据（内置 Mock，无需网络）
 *
 * 返回 GeoJSON FeatureCollection，包含全球主要河流简化线段。
 * 通过 bbox 过滤仅返回与视口相交的河流。
 *
 * @param bbox [minLng, minLat, maxLng, maxLat]
 * @param margin 扩展边距（度），默认 2°，确保边界附近河流不被截断
 */
export function fetchRiverData(
  bbox: [number, number, number, number],
  margin: number = 2,
): GeoJSON.FeatureCollection {
  const [minLng, minLat, maxLng, maxLat] = bbox;
  const extMinLng = minLng - margin;
  const extMinLat = minLat - margin;
  const extMaxLng = maxLng + margin;
  const extMaxLat = maxLat + margin;

  const filtered = MOCK_RIVERS_GEOJSON.features.filter(f => {
    // B3530：mock 数据也可能被测试注入缺口（geometry 缺失）→ 防御，避免 `undefined.coordinates`
    if (!f?.geometry) return false;
    const coords = f.geometry.type === 'LineString'
      ? (f.geometry as GeoJSON.LineString).coordinates
      : (f.geometry as GeoJSON.MultiLineString).coordinates.flat();
    return coords.some((c: number[]) =>
      c[0] >= extMinLng && c[0] <= extMaxLng &&
      c[1] >= extMinLat && c[1] <= extMaxLat
    );
  });

  return { type: 'FeatureCollection', features: filtered };
}

/**
 * 同步版缓存清除（兼容旧接口）。
 *
 * @unwired 已知未接线（B4829）：旧接口兼容壳，无消费者。
 */
export function clearTerrainCacheSync(): void {
  MEMORY_CACHE.clear();
  demCache.clear().catch(() => {});
}

// ═══════════════════════════════════════════
// 缓存状态指示器
// ═══════════════════════════════════════════

/** DEM 缓存状态 */
export type DEMCacheStatus = 'cached' | 'loading' | 'not_cached';

/**
 * 检查指定区域的 DEM 缓存状态（不触发加载）
 * 依次检查内存 → IndexedDB，返回最高命中层级
 */
export async function getDEMCacheStatus(
  bbox: [number, number, number, number],
  resolution: number = 30,
): Promise<DEMCacheStatus> {
  try {
    const key = cacheKey(bbox, resolution);
    // L1：内存
    const memEntry = MEMORY_CACHE.get(key);
    if (memEntry && Date.now() - memEntry.timestamp < MEMORY_CACHE_TTL) {
      return 'cached';
    }
    // L2：IndexedDB
    const dbEntry = await demCache.get(key);
    if (dbEntry) return 'cached';
    return 'not_cached';
  } catch (err) {
    logger.warn("dem", "getDEMCacheStatus 异常:", err);
    return 'not_cached';
  }
}

// ═══════════════════════════════════════════
// DEM 预缓存（常用城市）
// ═══════════════════════════════════════════

/** 常用城市中心坐标及推荐 bbox（度）—— 20+ 中国主要城市 */
const PRECACHE_CITIES: Array<{ name: string; bbox: [number, number, number, number] }> = [
  // 直辖市
  { name: '北京', bbox: [115.8, 39.4, 117.2, 40.6] },
  { name: '上海', bbox: [120.8, 30.7, 122.2, 31.8] },
  { name: '天津', bbox: [116.5, 38.7, 118.0, 39.8] },
  { name: '重庆', bbox: [105.8, 28.8, 107.2, 30.2] },
  // 省会 / 重要城市
  { name: '广州', bbox: [112.8, 22.6, 114.2, 23.6] },
  { name: '深圳', bbox: [113.6, 22.4, 114.8, 23.0] },
  { name: '成都', bbox: [103.5, 30.2, 104.8, 31.2] },
  { name: '西安', bbox: [108.4, 33.8, 109.6, 34.8] },
  { name: '武汉', bbox: [113.6, 30.0, 115.0, 31.2] },
  { name: '南京', bbox: [118.2, 31.6, 119.4, 32.6] },
  { name: '杭州', bbox: [119.6, 29.8, 121.0, 30.8] },
  { name: '长沙', bbox: [112.4, 27.8, 113.6, 28.8] },
  { name: '郑州', bbox: [113.0, 34.2, 114.4, 35.2] },
  { name: '济南', bbox: [116.4, 36.2, 117.6, 37.2] },
  { name: '沈阳', bbox: [122.6, 41.2, 124.0, 42.4] },
  { name: '哈尔滨', bbox: [125.6, 45.0, 127.4, 46.4] },
  { name: '昆明', bbox: [102.0, 24.4, 103.6, 25.6] },
  { name: '福州', bbox: [118.6, 25.6, 120.0, 26.6] },
  { name: '合肥', bbox: [116.6, 31.2, 117.8, 32.4] },
  { name: '太原', bbox: [111.8, 37.4, 113.2, 38.4] },
  { name: '兰州', bbox: [103.0, 35.6, 104.6, 36.6] },
  { name: '贵阳', bbox: [106.0, 26.0, 107.6, 27.2] },
  { name: '南宁', bbox: [107.6, 22.2, 109.2, 23.4] },
  { name: '拉萨', bbox: [90.6, 29.2, 92.0, 30.0] },
  { name: '乌鲁木齐', bbox: [86.6, 43.0, 88.4, 44.4] },
  { name: '呼和浩特', bbox: [111.0, 40.2, 112.4, 41.4] },
  // 港澳台
  { name: '台北', bbox: [121.0, 24.6, 122.0, 25.4] },
  { name: '香港', bbox: [113.7, 22.1, 114.5, 22.6] },
  { name: '澳门', bbox: [113.2, 21.8, 113.8, 22.4] },
];

/**
 * 预缓存常用城市 DEM 数据（后台静默执行，不影响用户操作）。
 *
 * @unwired 已知未接线（B4829）：城市批量预热未接任何入口（B3039 的服务端预热是 worker 模块加载，
 * 与"按城市预取 DEM"是两条链）；保留能力，等有产品需求再接线。
 *
 * @param onItemProgress 每个城市完成时回调 (cityName, index, total)
 * @param resolution     分辨率（米），默认 90（预缓存用低分辨率节省空间）
 */
export async function prefetchCityDEM(
  onItemProgress?: (cityName: string, index: number, total: number) => void,
  resolution: number = 90,
): Promise<void> {
  const total = PRECACHE_CITIES.length;
  for (let i = 0; i < total; i++) {
    const city = PRECACHE_CITIES[i];
    try {
      // 检查是否已缓存
      const status = await getDEMCacheStatus(city.bbox, resolution);
      if (status === 'cached') {
        onItemProgress?.(city.name, i, total);
        continue;
      }
      // 后台拉取，忽略进度回调
      await fetchTerrainData(city.bbox, resolution);
      onItemProgress?.(city.name, i, total);
    } catch (err) {
      // 预缓存失败不影响主流程，静默跳过
      logger.warn("dem", `预缓存城市 ${city.name} 失败:`, err);
      onItemProgress?.(city.name, i, total);
    }
  }
}

// ═══════════════════════════════════════════
// 合成 DEM（降级/测试用）
// ═══════════════════════════════════════════

/** 客户端合成 DEM（所有数据源不可用时降级）
 * 支持平原模式（高差<5m的平坦地形+微地形起伏+水系凹地）
 */
/** B4445：导出供行为锁验证「有效分辨率」修正（此前是模块私有） */
export function generateSyntheticDEM(
  bbox: [number, number, number, number],
  resolution: number,
  mode: 'mountain' | 'flat' = 'mountain',
): DEMGrid {
  // 使用 30×30 网格确保地图渲染时有足够的采样点
  const size = 30;
  const data = new Float32Array(size * size);

  if (mode === 'flat') {
    // ── 平原模式：高差<5m的平坦地形 ──
    // 基础高程：基准 50m + 微小倾斜
    const baseElev = 50;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        // 微小倾斜（模拟平原微地形）
        const microSlope = 0.02 * (r + c);
        // 微地形起伏：使用正弦波模拟自然平坦地形
        const microUndulation = 0.8 * Math.sin(c * 0.3) * Math.cos(r * 0.2);
        // 水系凹地：中心偏南位置设低洼区
        const nx = c / size - 0.5;
        const ny = r / size - 0.5;
        const depression = -1.5 * Math.exp(-((nx - 0.1) ** 2 + (ny - 0.2) ** 2) * 20);
        data[r * size + c] = baseElev + microSlope + microUndulation + depression;
      }
    }
  } else {
    // ── 山地模式：原始合成地形（200m+高差）──
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const nx = (c / size - 0.5) * 2;
        const ny = (r / size - 0.5) * 2;
        let elev = 200 * Math.exp(-((nx + 0.1) ** 2 + (ny + 0.3) ** 2) * 3);
        elev += 80 * Math.exp(-((nx + 0.4) ** 2 + ny ** 2) * 5);
        elev += 70 * Math.exp(-((nx - 0.35) ** 2 + (ny + 0.05) ** 2) * 5);
        elev += 50;
        data[r * size + c] = Math.max(0, elev);
      }
    }
  }

  /**
   * B4445 —— **`resolution` 必须是"有效每格米数"，不是"请求值"**。
   *
   * 现场（秦始皇陵，R=10km）：合成兜底网格恒为 30×30，而 `resolution` 照抄请求的 30m
   * ⇒ 报告里写"分辨率 30m"，实际每格 **666m**（10km 跨度的 1/30）。
   * 下游所有按 `resolution` 换算的判据（坡度、悬崖 1 格邻域、明堂半径像素）都会**按 30m 执行**，
   * 在 666m 网格上等于失真 22 倍。
   */
  const midLat = ((bbox[1] + bbox[3]) / 2) * (Math.PI / 180);
  const spanM = Math.max(
    (bbox[2] - bbox[0]) * 111000 * Math.cos(midLat),
    (bbox[3] - bbox[1]) * 111000,
  );
  const effective = spanM > 0 ? Math.round((spanM / size) * 10) / 10 : resolution;
  return { width: size, height: size, data, bbox, resolution: effective };
}

// ═══════════════════════════════════════════
// OpenStreetMap 水体/道路查询（Overpass API）
// ═══════════════════════════════════════════

/** 将米半径转换为度数近似值（用于 OSM 查询边界） */
function metersToDegrees(meters: number, lat: number): { dLat: number; dLng: number } {
  const dLat = meters / 111000;
  const dLng = meters / (111000 * Math.cos(lat * Math.PI / 180));
  return { dLat, dLng };
}

/**
 * 执行 Overpass 查询（水体/道路共用）：
 * - 代理模式（默认）：POST /api/geo/overpass-proxy，body {ql}（JSON）——服务端为唯一出站出口，客户端零直连
 * - 直连模式（构建期 VITE_TILE_PROXY_ENABLED=false）：POST overpass-api.de form-encoded data=
 * 返回解析后 JSON；请求失败/非 200 返回 null（调用方降级为空集，不抛异常）。
 */
/** B1246：单次尝试（代理模式失败透传服务端 error 便于诊断；直连模式静默） */
/**
 * B3750 — **服务端跑引擎时，`/api/geo/overpass-proxy` 这个相对路径是无效的**。
 *
 * 由来（用户反馈"真实水系/道路缺失、标识不准"）：线上阴宅报告里
 * `osmDegraded:true, osmDegradedDetail:"全部"` —— OSM 水体/道路/桥塔**整体拉取失败**。
 * 根因不是网络也不是数据源：`TILE_PROXY_ENABLED` 的判据是
 * `import.meta.env.VITE_TILE_PROXY_ENABLED !== 'false'`，服务端构建里 `import.meta.env` 为 undefined
 * → 恒 true → 走 `fetch('/api/geo/overpass-proxy')`；而 **Node 侧相对 URL 直接抛错**
 * （`Failed to parse URL from /api/geo/overpass-proxy`）→ 每次尝试立即 null → 三级重试全败 → "全部"。
 * 于是 3D 里只剩 DEM 推测水系，真实河道/道路从来没进来过。
 *
 * 处置（最小改动、不改既有客户端行为）：
 * - Node 侧优先用 **本机回环 base**（`XMSY_SELF_BASE`，由 `server.ts` 启动时注入）拼绝对 URL；
 * - 浏览器侧保持相对路径（同源）；
 * - 仅当显式关闭代理时直连（并补 `User-Agent`：overpass-api.de 缺 UA 会直接 **406**）。
 */
// B3755：统一走 `utils/self_url`（同一个坑已在 satellite_index / fallback_log 各踩一次）。
// 保留 `SELF_BASE` 这个名字：本文件的多处判据（`TILE_PROXY_ENABLED || SELF_BASE`）按它工作。
const SELF_BASE = selfBase();

/** 代理地址：Node 侧必须绝对；浏览器侧保持相对（同源、零配置） */
function overpassProxyUrl(): string {
  return SELF_BASE ? `${SELF_BASE}${OVERPASS_PROXY_URL}` : OVERPASS_PROXY_URL;
}

async function postOverpassAttempt(query: string, signal: AbortSignal): Promise<any | null> {
  try {
    const resp = (TILE_PROXY_ENABLED || SELF_BASE)
      ? await fetch(overpassProxyUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'User-Agent': 'xingming-analysis/1.0 (osm proxy)' },
          body: JSON.stringify({ ql: query }),
          signal,
        })
      : await fetch(OSM_OVERPASS_URL_DIRECT, {
          method: 'POST',
          // overpass-api.de 对缺 UA 的请求直接 406（实测 1.7s 返回 406）
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'xingming-analysis/1.0' },
          body: `data=${encodeURIComponent(query)}`,
          signal,
        });
    if (!resp.ok) {
      // B1246：代理 502 带 {error} 诊断文本（镜像轮换全败/超时），透传日志便于定位
      try {
        const errBody = (await resp.json()) as { error?: string; kind?: string };
        if (errBody?.error) {
          logger.warn('dem', `Overpass 通道失败（HTTP ${resp.status}）: ${errBody.error}`);
          /**
           * B3768：这行诊断是**通道级**结论（"镜像全败/全超时"），不是"这次查询刚好不行"。
           * 既然通道不通，同一进程里再按半径/重试打四五次只是把 10s 变 40s（实测 40.8s → 10s）。
           *
           * B4359：**优先认机器可读字段 `kind`**。原判据只匹配 `网络异常或查询超时（…完整 0` 这一种措辞，
           * 而代理实际回的是 `Overpass 服务异常 (HTTP 400)，5 镜像：完整 0，网络错误 4，HTTP 400`
           * ⇒ **永远匹配不上**（11-12/13 实测：该端点 502 的 p50 = 15,012ms，每次都要等满超时）。
           * 措辞匹配保留为兜底（老代理/直连模式）。
           */
          const channelKind = errBody.kind === 'channel';
          const channelWording = isChannelLevelOverpassError(resp.status, errBody.error);
          if (channelKind || channelWording) markOsmChannelDead(errBody.error);
        }
      } catch { /* 非 JSON 错误体，忽略 */ }
      return null;
    }
    // B4051：拿到 2xx 就是通道活着 —— 立刻解除冷却（否则上一次的偶发失败会继续拦 2 分钟）
    clearOsmChannelCooldown();
    return await resp.json();
  } catch (err) {
    // B3751 — **这里原本是彻底静默的 `catch {}`**：`postOverpassQuery` 只打「首次失败，重试 1 次」，
    // 于是"为什么失败"（URL 错/超时/非 JSON/连接被拒）在日志里永远看不到——
    // B3750 排查时只能靠外部探针反推。失败可以不阻断主流程，但**不能不可观测**。
    const detail = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    logger.warn('dem', `Overpass 单次尝试异常（${overpassProxyUrl()}）: ${detail}`);
    return null;
  }
}

/**
 * 执行 Overpass 查询（水体/道路共用）：
 * - 代理模式（默认）：POST /api/geo/overpass-proxy，body {ql}（JSON）——服务端为唯一出站出口，客户端零直连
 * - 直连模式（构建期 VITE_TILE_PROXY_ENABLED=false）：POST overpass-api.de form-encoded data=
 * - B1246：失败自动重试 1 次（瞬时网络抖动/单镜像超时兜底；服务端内部已做镜像轮换）
 * 返回解析后 JSON；两次均失败返回 null（调用方降级，不抛异常）。
 */
async function postOverpassQuery(query: string, signal: AbortSignal): Promise<any | null> {
  const first = await postOverpassAttempt(query, signal);
  if (first !== null) return first;
  // B3768：首次尝试已拿到"通道级失败"结论（镜像全败/全超时）→ 这一层也别再重试，
  // 否则 10s 变 20s（外层还有半径级重试，实测能把一次查询拖到 40s）。
  if (OSM_CHANNEL_FAILED_UNTIL.size > 0 && [...OSM_CHANNEL_FAILED_UNTIL.values()].some((v) => v > Date.now())) {
    logger.warn('dem', 'Overpass 通道已判定不可用（B3768），跳过本次重试');
    return null;
  }
  logger.warn('dem', 'Overpass 查询首次失败，重试 1 次…');
  return await postOverpassAttempt(query, signal);
}

/**
 * 通过 OpenStreetMap Overpass API 获取附近水体
 *
 * @param lat 中心纬度
 * @param lng 中心经度
 * @param radius 查询半径（米），默认 2000m
 * @returns 水体列表
 */
// 两段式重跑复用缓存（DEFER 项）：Pass 2 与 Pass 1 中心/半径相近时直接返回，不重发 Overpass 请求。
// 键按 100m 粒度取整。
// B1412：TTL 5min → 24h、容量 50 → 200——OSM 水体/道路/桥塔属低频变化地物，
// 5min TTL 导致 uncached 报告变体（条文指纹/补丁变化）在 10min 报告缓存失效后重复打
// Overpass（单查询 timeout:15s，两段最多 2 次串行），是 /api/fengshui/yin avg 14s/max 154s 的
// 主要服务端可优化项（20260919-22 user_activity 实录）。24h 陈旧窗口与 dem_cache/报告缓存口径一致
// （静态地学数据可接受陈旧，B1407 serve-stale 先例）；仅成功结果入缓存（null 失败不缓存，重试窗口不变）。
const OSM_CACHE = new Map<string, { data: unknown; ts: number }>();
const OSM_CACHE_TTL = 24 * 60 * 60 * 1000;
const OSM_CACHE_MAX = 200;
/** B1414：Overpass 单次要素查询墙钟总预算（水体/道路扩半径失败链封顶，详见使用处注） */
let OVERPASS_FETCH_BUDGET_MS = 30_000;
/** 测试注入钩子（仿 setDemCacheDirForTest 体例）：缩短预算验证超时停试路径 */
export function setOverpassFetchBudgetForTest(ms: number): void { OVERPASS_FETCH_BUDGET_MS = ms; }
/**
 * B4308 — **缓存键已量化，查询体也必须量化**。
 *
 * `osmCacheKey` 用 `toFixed(3)`（约 111m 网格）与 100m 半径，因此相距几十米的两点**共用一个 key**；
 * 但三处查询体（water / road / bridgetower）原先把**未量化**的经纬度写进 Overpass bbox
 * 于是同一个 key 下"谁先到就缓存谁那一次的窗口"，后到请求拿到别人点位的窗口（顺序依赖）。
 *
 * 处置：查询中心**先对齐到与缓存键同一网格**（3 位小数）⇒ key 与查询体一一对应，结果可复现。
 * 代价（如实）：窗口最多平移约 55m（纬度半格）/ 约 46m（34N 经度半格），相对 2000-3000m 半径 <3%。
 */
export function snapOsmQueryCenter(lat: number, lng: number): [number, number] {
  const q = (v: number) => {
    const n = Math.round(v * 1000) / 1000;
    return n === 0 ? 0 : n;
  };
  return [q(lat), q(lng)];
}

function osmCacheKey(prefix: string, lat: number, lng: number, radius: number): string {
  return `${prefix}:${lat.toFixed(3)}:${lng.toFixed(3)}:${Math.round(radius / 100) * 100}`;
}
/**
 * B4320c —— **空结果不许按 24h 缓存**。
 *
 * 现场（2026-11-11，2km 请求）：`osmTimings.earlyWaterMs = 3ms`（进程内缓存命中），
 * 而报告 `waterSourceBreakdown = { osm: 0, demInferred: 4 }`；同一坐标直接调
 * `fetchOSMWaterBodies(34.3817, 109.2785, 2480)` 能拿到 **15 条水**。
 * ⇒ 该 key 曾被写入**空数组**（上游瞬时给空/被限流），而空结果与正常结果一样缓存 **24 小时**
 * ⇒ 这个格子一整天都"没有水系"。这是"大水系会遗漏"的另一半原因（用户反馈 B4320）。
 *
 * 处置：空数组只缓存 `OSM_EMPTY_TTL_MS`（默认 **10 分钟**），非空仍 24h。
 */
export const OSM_EMPTY_TTL_MS = (() => {
  const v = Number(process.env.OSM_EMPTY_TTL_MS ?? 10 * 60 * 1000);
  return Number.isFinite(v) && v >= 0 ? v : 10 * 60 * 1000;
})();

/** 供锁与诊断：这份数据应该缓存多久（空数组走短 TTL） */
export function describeOsmCacheTtlMs(data: unknown): number {
  return Array.isArray(data) && data.length === 0 ? OSM_EMPTY_TTL_MS : OSM_CACHE_TTL;
}

function getOsmCached(key: string): unknown {
  const hit = OSM_CACHE.get(key);
  // B4320c：空结果只缓存 OSM_EMPTY_TTL_MS（默认 10 分钟），非空仍 24h——否则一次瞬时空响应会锁死该格子一整天
  if (hit && Date.now() - hit.ts < describeOsmCacheTtlMs(hit.data)) return hit.data;
  OSM_CACHE.delete(key);
  return undefined;
}
function setOsmCache(key: string, data: unknown): void {
  OSM_CACHE.set(key, { data, ts: Date.now() });
  if (OSM_CACHE.size > OSM_CACHE_MAX) {
    const oldest = OSM_CACHE.keys().next().value;
    if (oldest) OSM_CACHE.delete(oldest);
  }
}

/**
 * B3765 — **同一个查询"在飞"的时候不该再发一次**。
 *
 * 由来：`OSM_CACHE` 只在**请求完成之后**才把结果放进去。而阴宅分析现在有两处同时要水体
 * ——「3.5 水系禁区（寻龙前）」与「6.5 OSM 扇出（评分前）」，中心/半径完全相同（B3754 已统一），
 * 但在网络层它们是**并发**发出的：缓存里都还没有东西 → 同一份 Overpass 查询发两遍，
 * 白烧一倍出站配额，也让"OSM 为什么那么慢"永远降不下来。
 *
 * 判据：同一个 `osmCacheKey` 只允许一个在飞 promise，其余调用者等同一个 promise
 * （成功/失败共享同一次结果——"失败"只是不再在飞，重试仍由各函数内部的重试链负责）。
 */

/**
 * B4326 —— **合并查询的"原料"通道**。
 *
 * 背景（8×8 交替冷点实测）：UI 每次分析发 **3 条** Overpass（water / roads / bridgeTower），
 * 每条都在服务端 fan-out 到多镜像 ⇒ 上游负载 ×3、墙钟由最慢者决定：
 * `PAR3 median 10,011ms` vs **`MERGED median 6,569ms`**（快 35%）。
 *
 * 做法：`fetchOsmBundleMerged()` 发**一条**合并 ql，按标签拆成三份放进本通道，再调三个既有函数 ——
 * 它们命中通道就**跳过网络**、只跑各自解析（解析层零改动）。通道**一次性**（取走即删）。
 */
const OSM_BUNDLE_HINT = new Map<string, unknown[]>();

function bundleHintKey(kind: 'water' | 'road' | 'bridgetower', lat: number, lng: number, radius: number): string {
  return `${kind}:${lat.toFixed(3)}:${lng.toFixed(3)}:${Math.round(radius / 100) * 100}`;
}

function takeBundleHint(kind: 'water' | 'road' | 'bridgetower', lat: number, lng: number, radius: number): unknown[] | undefined {
  const k = bundleHintKey(kind, lat, lng, radius);
  const v = OSM_BUNDLE_HINT.get(k);
  if (v) OSM_BUNDLE_HINT.delete(k);
  return v;
}

function putBundleHint(kind: 'water' | 'road' | 'bridgetower', lat: number, lng: number, radius: number, elements: unknown[]): void {
  OSM_BUNDLE_HINT.set(bundleHintKey(kind, lat, lng, radius), elements);
}

/**
 * 清空未消费的 hint（跨点位污染防护）。
 *
 * @unwired 已知未接线（B4829）：`b4326` 只对源码做字符串断言（`toContain('export function …')`），
 * **实际从未调用** ⇒ 该 `*ForTest` 钩子目前无测试使用（B4174 口径：钩子要么有测试用，要么不该导出）。
 */
export function __clearOsmBundleHintsForTest(): void { OSM_BUNDLE_HINT.clear(); }

const OSM_INFLIGHT = new Map<string, Promise<unknown>>();

/** 仅测试用：清空在飞表（避免跨用例串味） */
export function clearOsmInflightForTest(): void { OSM_INFLIGHT.clear(); }

/**
 * B3766 — **通道整体不可用时，每个查询都重烧一遍完整的重试链**。
 *
 * 实测（2026-10-26 晚，Overpass 镜像大面积不可达）：一次阴宅分析 **81s**——
 * OSM 扇出 40.1s（水体/道路各自「2 次重试 × 3 级半径」，单查询预算 30s）
 * + 扇出之后逐候选点的取数**又**烧 40.7s。同一时刻日志里只有
 * `Overpass 通道失败（HTTP 502）: 网络异常或查询超时（4 镜像：完整 0，网络错误 4）`。
 *
 * 判据：**「这个通道现在不通」是通道的属性，不是某个经纬度的属性**。
 * 因此失败后按 **prefix（water/road/bridgetower）** 记冷却窗口（默认 120s），
 * 窗口内直接返回 null（=失败，调用方照旧降级为纯 DEM），不再出站。
 * - 只对「失败」生效，**成功结果不受影响**（缓存仍是 24h）；
 * - 窗口不是永久：到点自动重试，且每次进入冷却打一次 warn（可统计，不刷屏）。
 */
const OSM_FAIL_COOLDOWN_MS = (() => {
  const n = Number(process.env.OSM_FAIL_COOLDOWN_MS ?? 120_000);
  return Number.isFinite(n) && n >= 0 && n <= 3_600_000 ? n : 120_000;
})();
const OSM_CHANNEL_FAILED_UNTIL = new Map<string, number>();
let OSM_COOLDOWN_SKIPS = 0;

/** 通道冷却观测（诊断 / 健康检查用） */
export function getOsmChannelCooldownState(): { cooldownMs: number; failedUntil: Record<string, number>; skipped: number } {
  const failedUntil: Record<string, number> = {};
  for (const [k, v] of OSM_CHANNEL_FAILED_UNTIL) if (v > Date.now()) failedUntil[k] = v;
  return { cooldownMs: OSM_FAIL_COOLDOWN_MS, failedUntil, skipped: OSM_COOLDOWN_SKIPS };
}

/** 仅测试用：清空通道冷却（含跳过计数） */
export function resetOsmFailureCooldownForTest(): void {
  OSM_CHANNEL_FAILED_UNTIL.clear();
  OSM_COOLDOWN_SKIPS = 0;
  OSM_LAST_PROBE_AT.clear();   // B4181：reset 必须清**全部**相关状态（B4171 的教训）
  OSM_HALF_OPEN_PROBES = 0;
}

/**
 * B3768 — **"通道级失败"与"这次查询失败"要分开**。
 *
 * `Overpass 通道失败（HTTP 502）: 网络异常或查询超时（N 镜像：完整 0，网络错误 N）`
 * 是"所有镜像都不可达"的结论；而 `Overpass 服务异常 (HTTP 504)` / 单镜像 5xx 仍可能是瞬时的。
 * 只有前者才值得立刻把整条通道判死（冷却），其余继续走原重试链。
 */
function isChannelLevelOverpassError(status: number, error: string): boolean {
  if (status !== 502) return false;
  const e = String(error || '');
  return e.includes('网络异常或查询超时（') && e.includes('完整 0');
}

/** 通道级失败 → 三个 prefix 一起冷却（同一条出站通道，没必要各自再撞一遍） */
function markOsmChannelDead(reason: string): void {
  if (OSM_FAIL_COOLDOWN_MS <= 0) return;
  const until = Date.now() + OSM_FAIL_COOLDOWN_MS;
  for (const prefix of ['water', 'road', 'bridgetower']) OSM_CHANNEL_FAILED_UNTIL.set(prefix, until);
  logger.warn('dem', `OSM 通道判定为不可用（${String(reason).slice(0, 120)}）→ 全部要素冷却 ${Math.round(OSM_FAIL_COOLDOWN_MS / 1000)}s（B3768）`);
}

/**
 * B4051 — **成功即解除冷却**（"通道现在通了"是事实，不该被上一次失败拦住）。
 *
 * 现场（2026-11-08，连续分析 4 个地块）：北京西站 9.7s **成功**、北京 11.2s **成功**，
 * 但随后的广州站 1.2s、武夷山 1.0s **全部元素为 0** —— 因为北京那次查询里
 * **第一次镜像尝试失败**（被判通道级失败）后重试成功；`markOsmChannelDead` 一旦置位，
 * 后续 120s 内所有点都直接跳过（`osmChannelInCooldown`）。
 *
 * 后果：一次瞬时抖动 = **接下来 2 分钟所有分析都没有水系/道路/铁路/桥**
 * ⇒ 用户看到的是"这一片什么都没有"，而通道其实已经恢复。
 *
 * 口径：冷却只用来避免"连续失败时反复重烧重试链"；**一旦有任何一次成功，冷却立即解除**。
 */
function clearOsmChannelCooldown(prefix?: string): void {
  if (OSM_CHANNEL_FAILED_UNTIL.size === 0) return;
  if (prefix) {
    OSM_CHANNEL_FAILED_UNTIL.delete(prefix);
  } else {
    OSM_CHANNEL_FAILED_UNTIL.clear();
  }
  logger.warn('dem', 'OSM 通道已恢复（本次有成功响应）→ 解除冷却（B4051）');
}

/**
 * B4181 — **half-open 探测**（冷却期内每 30s 放行一次）。
 *
 * 由来（挂账「bridgetower 通道冷却 120s 对连续多地块代价偏大」的**真实形态**）：
 * B4051 已经做了「一次成功即解除冷却」，但**冷却期内没有任何请求去试探** ——
 * 所有请求都在这一行被挡住，于是「通道其实早就恢复了」这个事实**永远传不进来**，
 * 2 分钟内所有地块（水系/道路/铁路桥）**全部为空**。
 *
 * 半开（circuit breaker 的标准形态）：
 * - 冷却期内，**每个 prefix 每 30s 放行 1 次**真实探测；
 * - 探测成功 ⇒ B4051 的 `clearOsmChannelCooldown()` 立刻解除整个窗口；
 * - 探测仍失败 ⇒ 重新计时，不额外延长。
 *
 * 代价：真故障时每 30s 多烧一次重试链（≈15s）；换回「恢复得早 90s」。
 * `OSM_HALF_OPEN_PROBE_MS`（默认 30000，0 = 关闭，退化为纯全封闭）。
 */
const OSM_HALF_OPEN_PROBE_MS = (() => {
  const n = Number(process.env.OSM_HALF_OPEN_PROBE_MS ?? 30_000);
  return Number.isFinite(n) && n >= 0 && n <= 600_000 ? n : 30_000;
})();
const OSM_LAST_PROBE_AT = new Map<string, number>();
let OSM_HALF_OPEN_PROBES = 0;

export function getOsmHalfOpenState(): { probeMs: number; probes: number } {
  return { probeMs: OSM_HALF_OPEN_PROBE_MS, probes: OSM_HALF_OPEN_PROBES };
}

function osmChannelInCooldown(prefix: string): boolean {
  const until = OSM_CHANNEL_FAILED_UNTIL.get(prefix);
  if (!until) return false;
  const now = Date.now();
  if (now >= until) { OSM_CHANNEL_FAILED_UNTIL.delete(prefix); return false; }
  // B4181：half-open —— 冷却期内每隔 probeMs 放行一次真实探测
  if (OSM_HALF_OPEN_PROBE_MS > 0) {
    const last = OSM_LAST_PROBE_AT.get(prefix) ?? 0;
    if (now - last >= OSM_HALF_OPEN_PROBE_MS) {
      OSM_LAST_PROBE_AT.set(prefix, now);
      OSM_HALF_OPEN_PROBES += 1;
      logger.warn('dem', `OSM *${prefix}* 通道冷却中，放行一次 half-open 探测（B4181；剩余 ${Math.round((until - now) / 1000)}s）`);
      return false;
    }
  }
  OSM_COOLDOWN_SKIPS += 1;
  return true;
}

export async function fetchOSMWaterBodies(
  lat: number,
  lng: number,
  radius: number = 2000,
): Promise<OSMWaterBody[] | null> {
  // B4308: 查询中心与缓存键同网格（见 snapOsmQueryCenter 注释）
  [lat, lng] = snapOsmQueryCenter(lat, lng);
  const ck = osmCacheKey('water', lat, lng, radius);
  const cached = getOsmCached(ck);
  if (cached !== undefined) return cached as OSMWaterBody[];
  // B3766：通道级冷却——Overpass 整体不可用时，别让每个点/每个半径都重烧一遍重试链
  if (osmChannelInCooldown('water')) {
    logger.warn('dem', 'OSM *water* 通道处于失败冷却中（B3766），本次直接降级不出站');
    return null;
  }
  // B3765：同一 key 在飞 → 复用同一个 promise（不再发第二遍 Overpass）
  const inflightKey = osmCacheKey('water', lat, lng, radius);
  const inflight = OSM_INFLIGHT.get(inflightKey);
  if (inflight) return inflight as Promise<OSMWaterBody[] | null>;
  const running = fetchOSMWaterBodies_uncached(lat, lng, radius);
  OSM_INFLIGHT.set(inflightKey, running);
  try {
    const result = await running;
    // null = 重试链彻底失败（dem_client 既有语义）→ 记通道冷却
    if (result === null && OSM_FAIL_COOLDOWN_MS > 0) {
      OSM_CHANNEL_FAILED_UNTIL.set('water', Date.now() + OSM_FAIL_COOLDOWN_MS);
      logger.warn('dem', 'OSM *water* 通道失败，冷却 %ss 内不再出站（B3766）', Math.round(OSM_FAIL_COOLDOWN_MS / 1000));
    }
    return result;
  } finally {
    OSM_INFLIGHT.delete(inflightKey);
  }
}

/** fetchOSMWaterBodies 的实际实现（B3765：外层只负责缓存与"在飞去重"） */
async function fetchOSMWaterBodies_uncached(
  lat: number,
  lng: number,
  radius: number,
): Promise<OSMWaterBody[] | null> {
  const ck = osmCacheKey('water', lat, lng, radius);
  const cached = getOsmCached(ck);
  if (cached !== undefined) return cached as OSMWaterBody[];

  /**
   * B4046 — **剔除纯步行/骑行道**（footway / steps / bridleway / cycleway）。
   *
   * 实测（2026-11-08，北京城区 1.2km 窗口，同一 Overpass 通道）：
   *   全要素（含四种步行/骑行道）⇒ **502 / 10.0s 失败**；
   *   去步行道                  ⇒ **200 / 6.8s / 463 条**。
   *
   * 依据：风水「路冲/反弓/割脚」判的是**车行道路**；步行台阶/自行车道既不构成路冲，
   * 又让城区查询数据量翻倍（residential/service 已占大头）。
   * **保留** service / track / path（B1268：田路/机耕道/墓园小路是乡村墓址的主要道路形态）。
   */
  const buildQuery = (r: number) => {
    const rd = metersToDegrees(r, lat);
    return `
    [out:json][timeout:15];
    (
      way["natural"="water"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
      way["waterway"="river"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
      way["waterway"="stream"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
      way["waterway"="canal"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
      // B1268：补 ditch/drain——乡村灌渠/排水沟在 OSM 大多标 ditch，用户反馈
      // 「田地河道隐约可见但识别不到」的实锤断点之一（乡村墓址主要水源形态）
      way["waterway"="ditch"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
      way["waterway"="drain"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
      way["landuse"="reservoir"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
    );
    out body geom;
  `;
  };

  // B1246：三级尝试 —— 原半径 → 原半径重试（瞬时抖动）→ 扩大半径 ×1.6（≤6000m，覆盖「中心偏水体」场景）。
  // 全部失败返回 null（区别于合法空结果 []，供调用方 W15 语义标记 osmFetchFailed）。
  // B1414：墙钟总预算 30s——失败链最坏 3 半径级×2 内部重试×20s abort=120s，
  // 是 /api/fengshui/yin max 154.7s 尾部主构成；封顶后最坏 ~40s。
  // 失败语义（仍 null）与快速失败场景出站次数（b1246 锁 6 次）不变。
  const budgetStart = Date.now();
  const attemptRadii = [radius, radius, Math.min(6000, Math.round(radius * 1.6))];
  for (let i = 0; i < attemptRadii.length; i++) {
    // B3768：第一级尝试若已拿到"通道级失败"结论，后续半径/重试不必再撞（40.8s → ~10s）
    if (i > 0 && osmChannelInCooldown('water')) {
      logger.warn('dem', 'OSM *water* 通道已被判定不可用（B3768），停止后续半径尝试 → 返回 null');
      return null;
    }
    if (i > 0 && Date.now() - budgetStart > OVERPASS_FETCH_BUDGET_MS) {
      logger.warn('dem', `OSM 水体查询超单次预算 ${OVERPASS_FETCH_BUDGET_MS}ms，停止后续半径尝试 → 返回 null`);
      return null;
    }
    const r = attemptRadii[i];
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);
      const __hintW = takeBundleHint('water', lat, lng, r);
      const json = __hintW ? { elements: __hintW } : await postOverpassQuery(buildQuery(r), controller.signal);
      clearTimeout(timeoutId);

      if (!json) {
        if (i === attemptRadii.length - 1) {
          logger.warn('dem', 'OSM 水体查询失败（代理或直连通道错误，含重试与扩半径）→ 返回 null');
          return null;
        }
        continue;
      }

      const elements = json.elements || [];

    const mapped = elements.map((el: any) => {
      const tags = el.tags || {};
      const geom = el.geometry || [];
      const coords: [number, number][] = geom.map((g: any) => [g.lat, g.lon]);

      // 计算到中心点的最近距离
      let minDist = Infinity;
      for (const [clat, clng] of coords) {
        const d = Math.sqrt((clat - lat) ** 2 + (clng - lng) ** 2) * 111000;
        if (d < minDist) minDist = d;
      }

      let type: OSMWaterBody['type'] = 'river';
      if (tags.natural === 'water' || tags.landuse === 'reservoir') type = 'lake';
      else if (tags.waterway === 'stream') type = 'stream';
      else if (tags.waterway === 'canal') type = 'canal';
      // B1268：ditch/drain 归入 stream 型（乡村灌渠/排水沟，线状细流）
      else if (tags.waterway === 'ditch' || tags.waterway === 'drain') type = 'stream';
      else if (tags.waterway === 'river') type = 'river';

      // B4343：有真实河宽就用真实河宽（`width` 优先，其次 `river:width`）
      const widthM = parseOsmWidthMeters(tags.width) ?? parseOsmWidthMeters(tags['river:width']);
      return {
        name: tags.name || '未命名水体',
        type,
        distance: Math.round(minDist),
        coordinates: coords,
        ...(widthM !== undefined ? { widthM } : {}),
      };
    });
    const result = mapped.filter((w: OSMWaterBody) => w.distance <= r);
    setOsmCache(ck, result);
    return result;
    } catch (err) {
      if (i === attemptRadii.length - 1) {
        logger.warn('dem', 'OSM 水体查询异常:', err);
        return null;
      }
    }
  }
  return null;
}

/**
 * 通过 OpenStreetMap Overpass API 获取附近道路
 *
 * @param lat 中心纬度
 * @param lng 中心经度
 * @param radius 查询半径（米），默认 1000m
 * @returns 道路列表
 */
export async function fetchOSMRoads(
  lat: number,
  lng: number,
  radius: number = 1000,
): Promise<OSMRoad[] | null> {
  // B4308: 查询中心与缓存键同网格（见 snapOsmQueryCenter 注释）
  [lat, lng] = snapOsmQueryCenter(lat, lng);
  const ck = osmCacheKey('road', lat, lng, radius);
  const cached = getOsmCached(ck);
  if (cached !== undefined) return cached as OSMRoad[];
  // B3766：通道级冷却——Overpass 整体不可用时，别让每个点/每个半径都重烧一遍重试链
  if (osmChannelInCooldown('road')) {
    logger.warn('dem', 'OSM *road* 通道处于失败冷却中（B3766），本次直接降级不出站');
    return null;
  }
  // B3765：同一 key 在飞 → 复用同一个 promise（不再发第二遍 Overpass）
  const inflightKey = osmCacheKey('road', lat, lng, radius);
  const inflight = OSM_INFLIGHT.get(inflightKey);
  if (inflight) return inflight as Promise<OSMRoad[] | null>;
  const running = fetchOSMRoads_uncached(lat, lng, radius);
  OSM_INFLIGHT.set(inflightKey, running);
  try {
    const result = await running;
    // null = 重试链彻底失败（dem_client 既有语义）→ 记通道冷却
    if (result === null && OSM_FAIL_COOLDOWN_MS > 0) {
      OSM_CHANNEL_FAILED_UNTIL.set('road', Date.now() + OSM_FAIL_COOLDOWN_MS);
      logger.warn('dem', 'OSM *road* 通道失败，冷却 %ss 内不再出站（B3766）', Math.round(OSM_FAIL_COOLDOWN_MS / 1000));
    }
    return result;
  } finally {
    OSM_INFLIGHT.delete(inflightKey);
  }
}

/** fetchOSMRoads 的实际实现（B3765：外层只负责缓存与"在飞去重"） */
async function fetchOSMRoads_uncached(
  lat: number,
  lng: number,
  radius: number,
): Promise<OSMRoad[] | null> {
  const ck = osmCacheKey('road', lat, lng, radius);
  const cached = getOsmCached(ck);
  if (cached !== undefined) return cached as OSMRoad[];

  const buildQuery = (r: number) => {
    const rd = metersToDegrees(r, lat);
    return `
    [out:json][timeout:15];
    (
way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|track|path)$"](${lat - rd.dLat},${lng - rd.dLng},${lat + rd.dLat},${lng + rd.dLng});
    );
    out body geom;
  `;
  };

  // B1246：三级尝试（同水体）—— 原半径 → 重试 → 扩大半径 ×1.6（≤6000m）；全败返回 null
  // B1414：同水体——墙钟总预算 30s 封顶失败链最坏 120s → ~40s
  const budgetStart = Date.now();
  const attemptRadii = [radius, radius, Math.min(6000, Math.round(radius * 1.6))];
  for (let i = 0; i < attemptRadii.length; i++) {
    // B3768：第一级尝试若已拿到"通道级失败"结论，后续半径/重试不必再撞（40.8s → ~10s）
    if (i > 0 && osmChannelInCooldown('road')) {
      logger.warn('dem', 'OSM *road* 通道已被判定不可用（B3768），停止后续半径尝试 → 返回 null');
      return null;
    }
    if (i > 0 && Date.now() - budgetStart > OVERPASS_FETCH_BUDGET_MS) {
      logger.warn('dem', `OSM 道路查询超单次预算 ${OVERPASS_FETCH_BUDGET_MS}ms，停止后续半径尝试 → 返回 null`);
      return null;
    }
    const r = attemptRadii[i];
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);
      const __hintR = takeBundleHint('road', lat, lng, r);
      const json = __hintR ? { elements: __hintR } : await postOverpassQuery(buildQuery(r), controller.signal);
      clearTimeout(timeoutId);

      if (!json) {
        if (i === attemptRadii.length - 1) {
          logger.warn('dem', 'OSM 道路查询失败（代理或直连通道错误，含重试与扩半径）→ 返回 null');
          return null;
        }
        continue;
      }

      const elements = json.elements || [];

    const mapped = elements.map((el: any) => {
      const tags = el.tags || {};
      const geom = el.geometry || [];
      const coords: [number, number][] = geom.map((g: any) => [g.lat, g.lon]);

      let minDist = Infinity;
      for (const [clat, clng] of coords) {
        const d = Math.sqrt((clat - lat) ** 2 + (clng - lng) ** 2) * 111000;
        if (d < minDist) minDist = d;
      }

      const highway = tags.highway || 'other';
      /**
       * B2555：山路/步道标记（供 3D 虚线渲染与就近截断）。
       *
       * B4054 — **与查询口径对齐**：B4046 已把 `footway / steps / bridleway / cycleway` 从
       * Overpass 查询里剔除（纯步行/骑行道，城区数据量翻倍且风水「路冲/反弓」判的是车行道），
       * 但这里仍列着它们 —— 形成"列表里有、永远不会出现"的误导（实测 3D `roadsTrailIn` 91 → 8，
       * 我一度以为是山路被误删，查下来是查询侧已去掉、本表没同步）。
       */
      const TRAIL_TYPES = ['track', 'path'];
      let type: OSMRoad['type'] = 'other';
      // B1268：service/track 纳入类型映射（田路/机耕道/墓园小路，乡村墓址道路主体）
      if (['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'service', 'track'].includes(highway)) {
        type = highway as OSMRoad['type'];
      }

      return {
        name: tags.name || '未命名道路',
        type,
        distance: Math.round(minDist),
        coordinates: coords,
        // B2555：透出 highway 原值 + isTrail（B1028 消费契约）
        highway: tags.highway,
        isTrail: TRAIL_TYPES.includes(tags.highway),
        /**
         * B5656 —— **保留 OSM 的 tunnel / bridge / layer**（`OSMRoad` 里早有这三个字段，
         * 但此前的映射把它们丢了 ⇒ 下游把隧道当成地面道路判「路反弓/路冲」）。
         * 现场（关林，34.6183/112.4583）：`龙门大道隧道` 在 91m 处被判路反弓并**硬否决**，
         * 同名路段在 80m 处又被判「环抱 +7」—— 同一段下穿路既奖又罚。
         */
        tunnel: tags.tunnel === 'yes' || tags.tunnel === 'true' ? true : undefined,
        bridge: tags.bridge === 'yes' || tags.bridge === 'true' ? true : undefined,
        layer: tags.layer !== undefined && Number.isFinite(Number(tags.layer)) ? Number(tags.layer) : undefined,
      };
    });
    const result = mapped.filter((rr: OSMRoad) => rr.distance <= r);
    setOsmCache(ck, result);
    return result;
    } catch (err) {
      if (i === attemptRadii.length - 1) {
        logger.warn('dem', 'OSM 道路查询异常:', err);
        return null;
      }
    }
  }
  return null;
}

/**
 * 通过 OpenStreetMap Overpass API 获取附近桥体/塔类/铁路（单请求合并查询，寻龙点穴优化 3.1）
 *
 * 桥体：way["highway"]["bridge"] + way["railway"]["bridge"]（OSM bridge tag 挂载于道路/铁路要素）
 * 塔类：power=tower / man_made=chimney|water_tower|communications_tower|tower|mast / generator:source=wind
 * 铁路：way["railway"~"^(rail|light_rail)$"]（重罚路）
 *
 * @returns { bridges, towers, railways }——请求失败返回 null（区别于合法空结果，W15 语义）；调用方降级按无数据处理
 */
export async function fetchOSMBridgesTowers(
  lat: number,
  lng: number,
  radius: number = 1000,
): Promise<OSMBridgeTowerResult | null> {
  // B4308: 查询中心与缓存键同网格（见 snapOsmQueryCenter 注释）
  [lat, lng] = snapOsmQueryCenter(lat, lng);
  const ck = osmCacheKey('bridgetower', lat, lng, radius);
  const cached = getOsmCached(ck);
  if (cached !== undefined) return cached as OSMBridgeTowerResult;
  // B3766：通道级冷却——Overpass 整体不可用时，别让每个点/每个半径都重烧一遍重试链
  if (osmChannelInCooldown('bridgetower')) {
    logger.warn('dem', 'OSM *bridgetower* 通道处于失败冷却中（B3766），本次直接降级不出站');
    return null;
  }
  // B3765：同一 key 在飞 → 复用同一个 promise（不再发第二遍 Overpass）
  const inflightKey = osmCacheKey('bridgetower', lat, lng, radius);
  const inflight = OSM_INFLIGHT.get(inflightKey);
  if (inflight) return inflight as Promise<OSMBridgeTowerResult | null>;
  const running = fetchOSMBridgesTowers_uncached(lat, lng, radius);
  OSM_INFLIGHT.set(inflightKey, running);
  try {
    const result = await running;
    // null = 重试链彻底失败（dem_client 既有语义）→ 记通道冷却
    if (result === null && OSM_FAIL_COOLDOWN_MS > 0) {
      OSM_CHANNEL_FAILED_UNTIL.set('bridgetower', Date.now() + OSM_FAIL_COOLDOWN_MS);
      logger.warn('dem', 'OSM *bridgetower* 通道失败，冷却 %ss 内不再出站（B3766）', Math.round(OSM_FAIL_COOLDOWN_MS / 1000));
    }
    return result;
  } finally {
    OSM_INFLIGHT.delete(inflightKey);
  }
}

/** fetchOSMBridgesTowers 的实际实现（B3765：外层只负责缓存与"在飞去重"） */
async function fetchOSMBridgesTowers_uncached(
  lat: number,
  lng: number,
  radius: number,
): Promise<OSMBridgeTowerResult | null> {
  const ck = osmCacheKey('bridgetower', lat, lng, radius);
  const cached = getOsmCached(ck);
  if (cached !== undefined) return cached as OSMBridgeTowerResult;
  const { dLat, dLng } = metersToDegrees(radius, lat);
  const south = lat - dLat;
  const north = lat + dLat;
  const west = lng - dLng;
  const east = lng + dLng;
  const bb = `(${south},${west},${north},${east})`;
  /**
   * B4050 — building 子查询用**小半径**（1/3），既保留「🏢 高建筑」功能，又不把整条查询拖超时。
   *
   * 背景：B4049f 把 building 从合并 ql 里**整段拆掉**（当时它是超时元凶），代价是
   * `osmBuildings` 变成跨地块恒定空（B4050 的触发率审计抓到）⇒ 面板那一行永远没有内容。
   * 量级：城区 1km 窗口的 `building[height]` 上万条；缩到 **~330m** 后约 1/9，且靠近穴位的
   * 高楼才是判据关心的（"高建筑压迫"是近穴要素）。
   */
  const bD = metersToDegrees(Math.max(150, Math.round(radius / 3)), lat);
  const bbBld = `(${lat - bD.dLat},${lng - bD.dLng},${lat + bD.dLat},${lng + bD.dLng})`;

  /**
   * B4049f — **拆掉 building 子查询**（城区量极大，是"桥塔查询失败"的主要负担）。
   *
   * 实测（2026-11-08）：合并查询里 `way["building"]["height"]` + `["building:levels"]` 在城区
   * 1km 窗口可能上万条 ⇒ 整条合并查询超时 ⇒ **通道级失败 ⇒ bridgetower 冷却 120s**
   * ⇒ 之后 2 分钟内所有点铁路/桥全 0（现场：北京西站成功 98/55，紧接着北京点失败、武夷山被冷却跳过）。
   *
   * `buildings` 的消费者只有面板「🏢 高建筑」一行（`YinResultsPanel`），且实测仅 0–2 条 ⇒
   * 去掉后由"建筑高度"专项（需求③）另行获取，不让它拖垮铁路/桥这条主判据链。
   * **解析侧保留 `buildings` 字段**（将来若单独查询可继续用）。
   */
  /** 轻量 ql：桥/塔/风机/铁路（**不含建筑**）——失败重试用（B4237） */
  const lightQuery = `
    [out:json][timeout:15];
    (
      way["highway"]["bridge"]${bb};
      way["railway"]["bridge"]${bb};
      node["power"="tower"]${bb};
      node["man_made"~"^(chimney|water_tower|communications_tower|tower|mast)$"]${bb};
      node["generator:source"="wind"]${bb};
      way["generator:source"="wind"]${bb};
      way["railway"~"^(rail|light_rail)$"]${bb};
    );
    out body geom;
  `;
  const query = `
    [out:json][timeout:15];
    (
      way["highway"]["bridge"]${bb};
      way["railway"]["bridge"]${bb};
      node["power"="tower"]${bb};
      node["man_made"~"^(chimney|water_tower|communications_tower|tower|mast)$"]${bb};
      node["generator:source"="wind"]${bb};
      way["generator:source"="wind"]${bb};
      way["railway"~"^(rail|light_rail)$"]${bb};
      way["building"]["height"]${bbBld};
      way["building"]["building:levels"]${bbBld};
    );
    out body geom;
  `;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 20000);
    const __hintB = takeBundleHint('bridgetower', lat, lng, radius);
    let json = __hintB ? { elements: __hintB } : await postOverpassQuery(query, controller.signal);
    clearTimeout(timeoutId);
    /**
     * B4237 — **整条失败时先"只舍建筑"再重试一次**。
     *
     * 判据：桥/塔/铁路是形煞主判据（桥煞/塔煞/铁路割脚），建筑只喂一条面板行 + `evalBuildingShas`；
     * 不能因为"建筑太重在城区超时"就把四项一起丢掉（实测 `roads 984 / bridges null / 建筑 0`）。
     * 只在**失败路径**多发一次请求，正常路径零额外开销。
     */
    let buildingsSkipped = false;
    if (!json) {
      logger.warn('dem', 'OSM 桥塔查询失败（含建筑子查询）→ 用"不含建筑"的轻量查询重试一次（B4237）');
      const c2 = new AbortController();
      const t2 = setTimeout(() => c2.abort(), 20000);
      try {
        json = await postOverpassQuery(lightQuery, c2.signal);
        buildingsSkipped = !!json;
      } finally {
        clearTimeout(t2);
      }
    }
    if (!json) {
      logger.warn('dem', 'OSM 桥塔查询失败（代理或直连通道错误）→ 返回 null');
      return null;
    }

    const bridges: OSMBridge[] = [];
    const towers: OSTower[] = [];
    const railways: OSMRailway[] = [];
    const buildings: OSMBuilding[] = []; // B3286
    const elements = json.elements || [];
    for (const el of elements) {
      const tags = el.tags || {};
      const geom = el.geometry || [];
      /**
       * B4049d — **几何兜底**（`center` / 单节点）。
       *
       * 实测（2026-11-08，北京西站 1km）：原 ql 用 `out body geom center;`，而 Overpass 的
       * **`center` 会覆盖 `geom`** ⇒ 返回 212 条但**全都没有 geometry** ⇒ 解析层
       * `coords.length < 2` 把 **295/301 个 element 全丢了**（诊断行：`elements=301 → bridges=0 railways=0`），
       * 而同一 ql 直连能看到 `rail 89 / bridge 39`。
       *
       * 修：① ql 改 `out body geom;`（有几何，实测 100 条 / geometry=8）；
       *     ② 解析层再兜一层 —— 万一上游只给 `center`（或单节点 way），用中心点当单点几何，
       *        判据（距离/类型）仍可用，3D 退化画点而不画线。
       */
      let coords: [number, number][] = geom.map((g: any) => [g.lat, g.lon]);
      if (coords.length < 2) {
        const c = (el as { center?: { lat?: number; lon?: number } }).center;
        if (c && Number.isFinite(c.lat) && Number.isFinite(c.lon)) {
          coords = [[Number(c.lat), Number(c.lon)]];
        }
      }
      if (coords.length < 1) {
        // B4049e：**node 类要素**（power=tower / man_made=* / 风机）没有 geometry/center，
        // 只有顶层 `lat`/`lon`。此前被一并丢弃（实测：塔 4 → 0，换了 ql 之后）。
        const n = el as { lat?: number; lon?: number };
        if (Number.isFinite(n.lat) && Number.isFinite(n.lon)) {
          coords.push([Number(n.lat), Number(n.lon)]);
        } else {
          continue;
        }
      }
      // 单点几何（center 兜底）允许继续：距离计算只需一个点
      const hasPath = coords.length >= 2;
      const id = `${el.type}/${el.id}`;

      if (tags.highway && tags.bridge) {
        if (!hasPath) continue;   // 桥需要有路径才能画（判据不需要，但桥的价值在形态）
        let minDist = Infinity;
        for (const [clat, clng] of coords) {
          const d = Math.sqrt((clat - lat) ** 2 + (clng - lng) ** 2) * 111000;
          if (d < minDist) minDist = d;
        }
        if (minDist > radius) continue;
        const highway = tags.highway;
        const type: OSMRoad['type'] = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential'].includes(highway)
          ? highway as OSMRoad['type'] : 'other';
        bridges.push({
          name: tags.name || '未命名桥',
          bridgeType: 'road',
          roadClass: type,
          distance: Math.round(minDist),
          coordinates: coords,
        });
        continue;
      }
      if (tags.railway && tags.bridge) {
        if (!hasPath) continue;
        let minDist = Infinity;
        for (const [clat, clng] of coords) {
          const d = Math.sqrt((clat - lat) ** 2 + (clng - lng) ** 2) * 111000;
          if (d < minDist) minDist = d;
        }
        if (minDist > radius) continue;
        bridges.push({
          name: tags.name || '铁路桥',
          bridgeType: 'rail',
          distance: Math.round(minDist),
          coordinates: coords,
        });
        continue;
      }
      if (tags.railway) {
        // 普通铁路（重罚路）—— B4049d：单点（center 兜底）也计入，判据只需距离

        let minDist = Infinity;
        for (const [clat, clng] of coords) {
          const d = Math.sqrt((clat - lat) ** 2 + (clng - lng) ** 2) * 111000;
          if (d < minDist) minDist = d;
        }
        if (minDist > radius) continue;
        railways.push({
          name: tags.name || '铁路',
          railType: tags.railway,
          distance: Math.round(minDist),
          coordinates: coords,
        });
        continue;
      }
      // B3286：高建筑（height 或 building:levels 标注的建筑）——阴宅人工地物补全
      if (tags.building && (tags.height || tags['building:levels'] || tags.estheight || tags['ref:height'])) {
        // B3289：高度多源解析（height → 专用标签 → 别名 → levels×3 推算 → 类型基准估值）
        const rh = resolveStructureHeight(tags as Record<string, unknown>, 'building');
        const height = rh.height;
        const pos0: [number, number] = el.center
          ? [el.center.lat, el.center.lon]
          : (coords.length > 0 ? coords[0] : (el.lat != null ? [el.lat, el.lon] : [0, 0]));
        if (pos0[0] === 0 && pos0[1] === 0) continue;
        const bd = Math.sqrt((pos0[0] - lat) ** 2 + (pos0[1] - lng) ** 2) * 111000;
        if (bd > radius) continue;
        buildings.push({
          name: tags.name || '未命名建筑',
          height,
          heightSource: rh.source,
          ...(tags.building ? { buildingType: String(tags.building) } : {}),
          distance: Math.round(bd),
          center: pos0,
        });
        continue;
      }
      if (tags.power === 'tower' || tags.man_made ||
          tags['generator:source'] === 'wind') {
        const pos: [number, number] = el.lat != null
          ? [el.lat, el.lon]
          : el.center ? [el.center.lat, el.center.lon] : (coords.length > 0 ? coords[0] : [0, 0]);
        if (pos[0] === 0 && pos[1] === 0) continue;
        const dist = Math.sqrt((pos[0] - lat) ** 2 + (pos[1] - lng) ** 2) * 111000;
        if (dist > radius) continue;
        let towerType: OSTower['towerType'] = 'tower';
        if (tags['generator:source'] === 'wind') towerType = 'wind_generator';
        else if (tags.power === 'tower') towerType = 'pylon';
        else if (tags.man_made === 'mast') towerType = 'mast';
        else if (tags.man_made === 'chimney') towerType = 'chimney';
        else if (tags.man_made === 'water_tower') towerType = 'water_tower';
        else if (tags.man_made === 'communications_tower') towerType = 'communications_tower';
        towers.push({
          name: tags.name || (towerType === 'wind_generator' ? '风力发电塔'
            : towerType === 'pylon' ? '输电铁塔'
            : towerType === 'chimney' ? '烟囱'
            : towerType === 'water_tower' ? '水塔'
            : towerType === 'communications_tower' ? '通信塔'
            : '塔杆'),
          towerType,
          position: pos,
          distance: Math.round(dist),
          // B3289：高度多源解析（风机/输电塔/烟囱等此前完全无高度信息）
          height: (() => {
            const rh = resolveStructureHeight(tags as Record<string, unknown>, towerType);
            return rh.height;
          })(),
          heightSource: resolveStructureHeight(tags as Record<string, unknown>, towerType).source,
        });
      }
    }
    bridges.sort((a, b) => a.distance - b.distance);
    towers.sort((a, b) => a.distance - b.distance);
    railways.sort((a, b) => a.distance - b.distance);
    const result: OSMBridgeTowerResult = { bridges, towers, railways, buildings, ...(buildingsSkipped ? { buildingsSkipped: true } : {}) };
    /**
     * B4048 — **全空结果不许长缓存**（24h）。
     *
     * 实测（2026-11-08，北京西站 1km）：直接查 Overpass 得 `railway 89 / bridge 39`，
     * 而引擎侧**始终 0** —— 因为某一次查询被截断（9 个子查询 + 建筑子查询，含 `building[height]`）
     * 后把**空结果写进 24h 缓存**，之后所有调用都命中这份空结果。
     *
     * 口径（与 B3777「没取到不许说成源里没有」同族）：
     *   · 全空（bridges+towers+railways+buildings 都是 0）**不缓存**（下次重查）——
     *     否则一次截断就会让该点"永久 0"（本批次实测就是 89 条铁路被缓存成 0）；
     *   · 部分空（例如只有 towers）正常缓存 —— 那是真实分布（城区无铁路很常见）。
     */
    const allEmpty = bridges.length === 0 && towers.length === 0 && railways.length === 0 && buildings.length === 0;
    /**
     * B4049b — **解析结果留痕**。实测（北京西站 1km）：查询耗时 6.6s 拿到响应，但
     * `bridges=0 / railways=0 / towers=4`，而同一 ql 直连返回 `rail 89 + bridge 39`。
     * 没有这一行就无法区分"上游没给"与"我们解析丢了"。
     */
    if (allEmpty || (railways.length === 0 && bridges.length === 0)) {
      // 注意：**生产构建会过滤 `logger.info`**（B3845 教训），诊断必须用 warn 才看得见
      logger.warn('dem', `OSM 桥塔解析：elements=${elements.length} → bridges=${bridges.length} towers=${towers.length} railways=${railways.length} buildings=${buildings.length}`);
    }
    /**
     * B4237：**`buildingsSkipped` 的结果不进 24h 缓存** —— 它缺的正好是建筑，
     * 而缓存会让"下次重试能拿到建筑"变成永远拿不到（B4048「全空不长缓存」的同款理由）。
     */
    if (!allEmpty && !buildingsSkipped) setOsmCache(ck, result);
    return result;
  } catch (err) {
    logger.warn('dem', 'OSM 桥塔查询异常:', err);
    return null;
  }
}

/**
 * B4326 —— **三件套合并成一条 Overpass 查询**（1 次 fan-out，而不是 3 次）。
 *
 * 实测（2026-11-11，8×8 交替冷点取中位数）：`PAR3 10,011ms` vs **`MERGED 6,569ms`**（快 35%），
 * 且上游请求数 ÷3（每条查询都会在服务端 fan-out 到多镜像，误伤率也随之下滑）。
 *
 * 语义保证：
 *  - **解析层零改动**：把合并结果按标签拆成三份塞进 `OSM_BUNDLE_HINT`，再调用三个既有函数；
 *  - 拆分谓词与各自 ql 的选择器**一一对应**（见 `splitMergedElements`）；
 *  - **失败即回退**：合并查询拿不到结果 ⇒ 返回 `null`，调用方照旧走三条独立查询（功能永不丢）。
 */
export interface OsmBundleResult {
  water: Awaited<ReturnType<typeof fetchOSMWaterBodies>>;
  roads: Awaited<ReturnType<typeof fetchOSMRoads>>;
  bridgeTower: Awaited<ReturnType<typeof fetchOSMBridgesTowers>>;
}

const ROAD_HIGHWAY_VALUES = new Set([
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service', 'track', 'path',
]);
const WATER_WAYWAY_VALUES = new Set(['river', 'stream', 'canal', 'ditch', 'drain']);
const MAN_MADE_TOWER_VALUES = new Set(['chimney', 'water_tower', 'communications_tower', 'tower', 'mast']);

/** 按标签把合并结果拆成三类（谓词与各自 ql 选择器一一对应） */
export function splitMergedElements(elements: unknown[]): { water: unknown[]; roads: unknown[]; bridgeTower: unknown[] } {
  const water: unknown[] = [];
  const roads: unknown[] = [];
  const bridgeTower: unknown[] = [];
  for (const el of elements ?? []) {
    const tags = ((el as { tags?: Record<string, string> })?.tags ?? {}) as Record<string, string>;
    // —— 水系：natural=water | waterway∈{river,stream,canal,ditch,drain} | landuse=reservoir
    if (tags.natural === 'water' || WATER_WAYWAY_VALUES.has(tags.waterway ?? '') || tags.landuse === 'reservoir') {
      water.push(el);
    }
    // —— 道路：highway∈白名单（含 bridge，因为桥本身也是 highway）
    if (ROAD_HIGHWAY_VALUES.has(tags.highway ?? '')) roads.push(el);
    // —— 桥塔：桥/铁路桥/电塔/构筑物/风机/铁路/建筑
    if (
      (tags.bridge && (tags.highway || tags.railway)) ||
      tags.power === 'tower' ||
      MAN_MADE_TOWER_VALUES.has(tags.man_made ?? '') ||
      tags['generator:source'] === 'wind' ||
      tags.railway === 'rail' || tags.railway === 'light_rail' ||
      tags.building
    ) {
      bridgeTower.push(el);
    }
  }
  return { water, roads, bridgeTower };
}

/**
 * 一次查询取齐水系/道路/桥塔（合并 ql）。
 * @returns 成功返回三者；**合并查询失败返回 null**（调用方应回退到三次独立查询）。
 */
export async function fetchOsmBundleMerged(args: {
  lat: number; lng: number;
  /** 水系半径（跟随寻龙范围） */
  waterRadius: number;
  /** 道路/桥塔近场半径 */
  nearRadius: number;
}): Promise<OsmBundleResult | null> {
  const [lat, lng] = snapOsmQueryCenter(args.lat, args.lng);
  const waterR = Math.max(2000, Math.round(args.waterRadius));
  const nearR = Math.max(1000, Math.round(args.nearRadius));
  const wd = metersToDegrees(waterR, lat);
  const nd = metersToDegrees(nearR, lat);
  const bbW = `(${lat - wd.dLat},${lng - wd.dLng},${lat + wd.dLat},${lng + wd.dLng})`;
  const bbN = `(${lat - nd.dLat},${lng - nd.dLng},${lat + nd.dLat},${lng + nd.dLng})`;
  // 建筑仍用小半径（B4050：城区建筑量极大）
  const bd = metersToDegrees(Math.max(150, Math.round(nearR / 3)), lat);
  const bbB = `(${lat - bd.dLat},${lng - bd.dLng},${lat + bd.dLat},${lng + bd.dLng})`;

  const merged = `
    [out:json][timeout:25];
    (
      way["natural"="water"]${bbW};
      way["waterway"="river"]${bbW};
      way["waterway"="stream"]${bbW};
      way["waterway"="canal"]${bbW};
      way["waterway"="ditch"]${bbW};
      way["waterway"="drain"]${bbW};
      way["landuse"="reservoir"]${bbW};
      way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|track|path)$"]${bbN};
      way["highway"]["bridge"]${bbN};
      way["railway"]["bridge"]${bbN};
      node["power"="tower"]${bbN};
      node["man_made"~"^(chimney|water_tower|communications_tower|tower|mast)$"]${bbN};
      node["generator:source"="wind"]${bbN};
      way["generator:source"="wind"]${bbN};
      way["railway"~"^(rail|light_rail)$"]${bbN};
      way["building"]["height"]${bbB};
      way["building"]["building:levels"]${bbB};
    );
    out body geom;
  `;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let json: { elements?: unknown[] } | null = null;
  try {
    json = (await postOverpassQuery(merged, controller.signal)) as { elements?: unknown[] } | null;
  } catch {
    json = null;
  } finally {
    clearTimeout(timer);
  }
  if (!json || !Array.isArray(json.elements)) return null;

  const parts = splitMergedElements(json.elements);
  // 三条 hint 按"调用方即将传入的半径"投放（水系用 waterR，道路/桥塔用 nearR）
  putBundleHint('water', lat, lng, waterR, parts.water);
  putBundleHint('road', lat, lng, nearR, parts.roads);
  putBundleHint('bridgetower', lat, lng, nearR, parts.bridgeTower);
  try {
    const [water, roads, bridgeTower] = await Promise.all([
      fetchOSMWaterBodies(lat, lng, waterR),
      fetchOSMRoads(lat, lng, nearR),
      fetchOSMBridgesTowers(lat, lng, nearR),
    ]);
    return { water, roads, bridgeTower };
  } catch {
    return null;
  } finally {
    // 未消费的 hint 一律清掉（防止串到别的点位）
    OSM_BUNDLE_HINT.delete(bundleHintKey('water', lat, lng, waterR));
    OSM_BUNDLE_HINT.delete(bundleHintKey('road', lat, lng, nearR));
    OSM_BUNDLE_HINT.delete(bundleHintKey('bridgetower', lat, lng, nearR));
  }
}

/**
 * B4328 —— **只合并「道路 + 桥塔」**（水系仍由 earlyWater 段负责，见下方注释）。
 *
 * 为什么不合水系：引擎是**两段式取水**——`earlyWater`（水系禁区掩膜，寻龙前就要）与 fan-out
 * 用的是同一个缓存键 ⇒ fan-out 那次水系其实是 **0ms 缓存命中**。把水系塞进合并查询等于**再查一遍网络**
 * （B4327 实测：`osmMs` 6,770 → 10,082ms，更慢，已回退）。
 *
 * 实测（8×8 交替冷点、乡村、互不重叠点位）：`PAR2 median 7,464ms` vs **`MERGED2 median 4,193ms`**（快 44%）。
 */
export interface OsmRoadsBundleResult {
  roads: Awaited<ReturnType<typeof fetchOSMRoads>>;
  bridgeTower: Awaited<ReturnType<typeof fetchOSMBridgesTowers>>;
}

/** 开关（默认开）：`OSM_BUNDLE_ROADS_BT=0` 可回到两次独立查询（A/B 与回退用） */
export const OSM_BUNDLE_ROADS_BT = (() => {
  const v = process.env.OSM_BUNDLE_ROADS_BT;
  return v !== '0';
})();

export async function fetchOsmRoadsBundleMerged(args: {
  lat: number; lng: number; nearRadius: number;
}): Promise<OsmRoadsBundleResult | null> {
  if (!OSM_BUNDLE_ROADS_BT) return null;
  const [lat, lng] = snapOsmQueryCenter(args.lat, args.lng);
  const nearR = Math.max(1000, Math.round(args.nearRadius));
  const nd = metersToDegrees(nearR, lat);
  const bn = `(${lat - nd.dLat},${lng - nd.dLng},${lat + nd.dLat},${lng + nd.dLng})`;
  const bd = metersToDegrees(Math.max(150, Math.round(nearR / 3)), lat);
  const bbB = `(${lat - bd.dLat},${lng - bd.dLng},${lat + bd.dLat},${lng + bd.dLng})`;
  const merged = `
    [out:json][timeout:25];
    (
      way["highway"~"^(motorway|trunk|primary|secondary|tertiary|residential|unclassified|service|track|path)$"]${bn};
      way["highway"]["bridge"]${bn};
      way["railway"]["bridge"]${bn};
      node["power"="tower"]${bn};
      node["man_made"~"^(chimney|water_tower|communications_tower|tower|mast)$"]${bn};
      node["generator:source"="wind"]${bn};
      way["generator:source"="wind"]${bn};
      way["railway"~"^(rail|light_rail)$"]${bn};
      way["building"]["height"]${bbB};
      way["building"]["building:levels"]${bbB};
    );
    out body geom;
  `;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let json: { elements?: unknown[] } | null = null;
  try {
    json = (await postOverpassQuery(merged, controller.signal)) as { elements?: unknown[] } | null;
  } catch { json = null; } finally { clearTimeout(timer); }
  if (!json || !Array.isArray(json.elements)) return null;

  const parts = splitMergedElements(json.elements);
  putBundleHint('road', lat, lng, nearR, parts.roads);
  putBundleHint('bridgetower', lat, lng, nearR, parts.bridgeTower);
  try {
    const [roads, bridgeTower] = await Promise.all([
      fetchOSMRoads(lat, lng, nearR),
      fetchOSMBridgesTowers(lat, lng, nearR),
    ]);
    return { roads, bridgeTower };
  } catch {
    return null;
  } finally {
    OSM_BUNDLE_HINT.delete(bundleHintKey('road', lat, lng, nearR));
    OSM_BUNDLE_HINT.delete(bundleHintKey('bridgetower', lat, lng, nearR));
  }
}
