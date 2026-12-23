# 后台缓存可视化（Admin Cache Viz）实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 为后台管理面板（`#/admin`）新增「缓存管理」Tab，管理员可查看/清空服务端三类缓存（内存 TTL、地理网格磁盘、瓦片磁盘），并附浏览器端缓存说明。

**Architecture:** 服务端三个进程级 TTL 缓存实例创建于 `server.ts`。为避免 `admin.ts` 反向 import `server.ts` 造成循环依赖，在 `engine_cache.ts` 内新增**命名注册表**（`server.ts` 创建实例时注册、`admin.ts` 只读查询）。`geo_cache_store.ts` / `tile_proxy.ts` 各新增只读统计与删除函数；`admin.ts` 挂载 8 个 `/api/admin/*` 端点（沿用 `adminGuard` 鉴权 + `appendAudit` 审计）；前端 `AdminPanel.tsx` 注册新 Tab + 新建 `CacheTab.tsx` 四区块 UI。

**Tech Stack:** Node.js + Express（server）、React + lucide-react + Tailwind（src/components/admin）、vitest + fetch 直测（tests/server）。测试命令：`npm run typecheck`（tsc --noEmit）、`npx vitest run tests/server/<file> --reporter=verbose`。

---

## 既有缓存/存储盘点（实现背景，无需改动）

| 缓存 | 位置 | 现状 | 本计划 |
|---|---|---|---|
| 内存 TTL：`auditSnapshotCache` / `engineResultCache` / `baseChartCache` | `server.ts` L670/L949/L986，`createTtlCache` 工厂 | 无统计、无端点 | Task 1-2、5 加总览/清空 |
| 地理网格磁盘缓存 | `server/geo_cache_store.ts`，`{data}/geo_cache/{fingerprint}/{geohash6}.json` | 仅 `GET /api/admin/geo-cache-stats` 统计 | Task 3、5 加单元列表/查看/删除/清理 |
| 瓦片磁盘缓存 | `server/routes/tile_proxy.ts`，`{data}/tile_cache/{layer}/{z}/{x}/{y}.png` | 无任何 admin 端点 | Task 4、5 加统计/清理 |
| 浏览器端缓存（cacheManager / DEM / 瓦片 / 日志） | `src/utils/cache_service.ts`、`dem_client.ts`、localStorage | 服务端不可见 | Task 7 静态说明清单 |

---

### Task 1: engine_cache.ts — 命中打点 + 命名注册表

**Files:**
- Modify: `server/engine_cache.ts`（整体 48 行，重写为 ~110 行）
- Test: `tests/server/engine_cache.test.ts`

- [ ] **Step 1: 追加失败测试**

在 `tests/server/engine_cache.test.ts` 顶部 import 增加：

```ts
import { createTtlCache, registerNamedCache, listNamedCaches, clearNamedCache } from '../../server/engine_cache';
```

在文件末尾追加：

```ts
describe('TtlCache 统计与命名注册表（admin 数据源）', () => {
  afterEach(() => {
    for (const { name } of listNamedCaches()) {
      if (name.startsWith('ut-cache-')) clearNamedCache(name);
    }
  });

  it('get 命中/未命中分别打点，stats 汇总', () => {
    const cache = createTtlCache<number>(10, 60_000);
    cache.set('a', 1);
    expect(cache.get('a')).toBe(1); // hit
    expect(cache.get('miss')).toBeNull(); // miss
    const s = cache.stats();
    expect(s.hits).toBe(1);
    expect(s.misses).toBe(1);
    expect(s.size).toBe(1);
    expect(s.maxEntries).toBe(10);
    expect(s.ttlMs).toBe(60_000);
  });

  it('clear 清空条目但保留累计命中统计', () => {
    const cache = createTtlCache<number>(10, 60_000);
    cache.set('a', 1);
    cache.get('a');
    cache.clear();
    expect(cache.size()).toBe(0);
    expect(cache.stats().hits).toBe(1);
  });

  it('registerNamedCache/listNamedCaches/clearNamedCache 联动', () => {
    const cache = createTtlCache<number>(5, 60_000);
    const name = `ut-cache-${Date.now()}`;
    registerNamedCache(name, cache);
    cache.set('k', 7);
    cache.get('k');
    const listed = listNamedCaches().find(c => c.name === name);
    expect(listed).toBeDefined();
    expect(listed!.stats.hits).toBe(1);
    expect(clearNamedCache(name)).toBe(true);
    expect(cache.size()).toBe(0);
    expect(clearNamedCache('ut-no-such')).toBe(false);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/engine_cache.test.ts --reporter=verbose`
Expected: 新 describe 内 3 个用例 FAIL（`stats is not a function` / `listNamedCaches is not a function`），原 5 用例 PASS。

- [ ] **Step 3: 重写 `server/engine_cache.ts`**

```ts
/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3.1：通用内存 TTL 缓存（服务端单实例假设下的进程级缓存）。
 * 用途：引擎计算去重——同一生辰的七政基础盘在 5 个单引擎 API 间共享，
 *       完整报告在同一生辰重复分析时直接命中，避免重复排盘。
 * 约束：maxEntries 超限淘汰最旧条目；TTL 过期条目视为未命中。
 * R-CACHE：get 打点命中/未命中；命名注册表供 admin 路由只读总览与清空
 *          （server.ts 创建实例时注册，避免 admin.ts 反向 import server.ts）。
 */

interface CacheEntry<T> {
  data: T;
  ts: number;
}

export interface TtlCacheStats {
  size: number;
  maxEntries: number;
  ttlMs: number;
  /** 进程级累计命中数（clear 不清零，保留观测值） */
  hits: number;
  /** 进程级累计未命中数（含 TTL 过期视为 miss；clear 不清零） */
  misses: number;
}

export interface TtlCache<T> {
  get(key: string): T | null;
  set(key: string, data: T): void;
  clear(): void;
  /** 当前条目数（测试/观测用） */
  size(): number;
  /** 命中统计快照（size 实时；hits/misses 为进程级累计值） */
  stats(): TtlCacheStats;
}

/** 创建进程级 TTL 缓存（默认 50 条 / 10 分钟，与既有 engineResultCache 口径一致） */
export function createTtlCache<T>(maxEntries = 50, ttlMs = 10 * 60 * 1000): TtlCache<T> {
  const map = new Map<string, CacheEntry<T>>();
  let hits = 0;
  let misses = 0;
  return {
    get(key: string): T | null {
      const entry = map.get(key);
      if (entry && Date.now() - entry.ts < ttlMs) {
        hits++;
        return entry.data;
      }
      misses++;
      return null;
    },
    set(key: string, data: T): void {
      if (map.size >= maxEntries) {
        const oldest = map.keys().next().value;
        if (oldest) map.delete(oldest);
      }
      map.set(key, { data, ts: Date.now() });
    },
    clear(): void {
      map.clear();
    },
    size(): number {
      return map.size;
    },
    stats(): TtlCacheStats {
      return { size: map.size, maxEntries, ttlMs, hits, misses };
    },
  };
}

// ═══════════════════════════════════════
// 命名注册表（server.ts 注册实例，admin.ts 只读/清空；规避循环依赖）
// ═══════════════════════════════════════

const namedCaches = new Map<string, TtlCache<unknown>>();

/** 注册命名缓存实例（重复注册同名覆盖；供 admin 总览） */
export function registerNamedCache<T>(name: string, cache: TtlCache<T>): void {
  namedCaches.set(name, cache as TtlCache<unknown>);
}

/** 全部已注册缓存 + 实时统计快照 */
export function listNamedCaches(): { name: string; stats: TtlCacheStats }[] {
  return [...namedCaches.entries()].map(([name, cache]) => ({ name, stats: cache.stats() }));
}

/** 清空指定命名缓存；名字不存在返回 false */
export function clearNamedCache(name: string): boolean {
  const cache = namedCaches.get(name);
  if (!cache) return false;
  cache.clear();
  return true;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/engine_cache.test.ts --reporter=verbose`
Expected: 全部 8 用例 PASS。

- [ ] **Step 5: 提交**

```bash
git add server/engine_cache.ts tests/server/engine_cache.test.ts
git commit -m "feat(admin): engine_cache 命中打点与命名注册表"
```

---

### Task 2: server.ts — 注册三个缓存实例

**Files:**
- Modify: `server.ts`（import L48；注册点 L670 后 / L949 后 / L986 后）

- [ ] **Step 1: 修改 import**

`server.ts` L48 原文：

```ts
import { createTtlCache } from './server/engine_cache.ts';
```

改为：

```ts
import { createTtlCache, registerNamedCache } from './server/engine_cache.ts';
```

- [ ] **Step 2: 三个创建点后各注册一行**

L670 处：

```ts
const auditSnapshotCache = createTtlCache<string>(50, 10 * 60 * 1000);
```

后追加：

```ts
registerNamedCache('auditSnapshotCache', auditSnapshotCache);
```

L949 处：

```ts
const engineResultCache = createTtlCache<any>(50, 10 * 60 * 1000);
```

后追加：

```ts
registerNamedCache('engineResultCache', engineResultCache);
```

L986 处：

```ts
const baseChartCache = createTtlCache<ReturnType<typeof computeBaseChart>>(50, 10 * 60 * 1000);
```

后追加：

```ts
registerNamedCache('baseChartCache', baseChartCache);
```

- [ ] **Step 3: 类型检查**

Run: `npm run typecheck`
Expected: 无新增错误（`server.ts` 编译通过）。

- [ ] **Step 4: 提交**

```bash
git add server.ts
git commit -m "feat(admin): server.ts 注册三个 TTL 缓存实例"
```

---

### Task 3: geo_cache_store.ts — 单元管理（列表/删除/清理）

**Files:**
- Modify: `server/geo_cache_store.ts`（在「统计」段落后、`SWEEP_INTERVAL_MS` 定义前插入新段，约 L506 后）
- Test: `tests/server/geo_cache.test.ts`

- [ ] **Step 1: 追加失败测试**

`tests/server/geo_cache.test.ts` L16-22 import 增加三个函数：

```ts
import {
  parseOverpassQL, categoryFingerprint, cellKeysFor, cellBboxOf,
  storeIntoCells, isFullyCovered, missingCells, collectElements, mergeElements,
  loadCell, saveCell, geoCacheStats, setGeoCacheDirForTest, clearGeoCacheForTest,
  stopGeoSweepTimer, MAX_QUERY_CELLS,
  listGeoCellFiles, deleteCell, clearGeoDiskCache,
  type Bbox,
} from '../../server/geo_cache_store';
```

文件末尾追加：

```ts
describe('geo_cache_store：单元管理（列表/删除/清理）', () => {
  let tmpDir = '';
  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'geo-cell-admin-'));
    clearGeoCacheForTest();
    setGeoCacheDirForTest(tmpDir);
  });
  afterEach(() => {
    clearGeoCacheForTest();
    stopGeoSweepTimer();
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const ELEM = { type: 'node', id: 1, lat: 31.2, lon: 121.4, tags: { amenity: 'school' } };

  it('listGeoCellFiles 全量/按分类列出，mtime 倒序', () => {
    const fpA = categoryFingerprint(['node["amenity"="school"]']);
    const fpB = categoryFingerprint(['node["amenity"="hospital"]']);
    saveCell(fpA, 'wtw3sm', { covered: [], elements: [ELEM], updatedAt: Date.now() });
    saveCell(fpA, 'wtw3sn', { covered: [{ s: 31.2, w: 121.4, n: 31.21, e: 121.41, ts: Date.now(), partial: true }], elements: [], updatedAt: Date.now() });
    saveCell(fpB, 'wtw3sp', { covered: [], elements: [], updatedAt: Date.now() });
    const all = listGeoCellFiles();
    expect(all.length).toBe(3);
    expect(all[0].mtimeMs).toBeGreaterThanOrEqual(all[1].mtimeMs); // 倒序
    expect(all[0].cellKey).toMatch(/^[0-9bcdefghjkmnpqrstuvwxyz]{6}$/);
    expect(all[0].bytes).toBeGreaterThan(0);
    const fpAOnly = listGeoCellFiles(fpA);
    expect(fpAOnly.length).toBe(2);
    expect(fpAOnly.every(c => c.fingerprint === fpA)).toBe(true);
    expect(fpAOnly.find(c => c.cellKey === 'wtw3sm')!.elements).toBe(1);
    expect(fpAOnly.find(c => c.cellKey === 'wtw3sn')!.partials).toBe(1);
  });

  it('deleteCell 删磁盘+内存缓存，重复删除返回 false', () => {
    const fp = categoryFingerprint(['node["amenity"="school"]']);
    saveCell(fp, 'wtw3sm', { covered: [], elements: [ELEM], updatedAt: Date.now() });
    expect(loadCell(fp, 'wtw3sm')).not.toBeNull();
    expect(deleteCell(fp, 'wtw3sm')).toBe(true);
    expect(loadCell(fp, 'wtw3sm')).toBeNull();
    expect(fs.existsSync(path.join(tmpDir, fp, 'wtw3sm.json'))).toBe(false);
    expect(deleteCell(fp, 'wtw3sm')).toBe(false);
  });

  it('clearGeoDiskCache 按分类/全量清理并返回删除数', () => {
    const fpA = categoryFingerprint(['node["amenity"="school"]']);
    const fpB = categoryFingerprint(['node["amenity"="hospital"]']);
    saveCell(fpA, 'wtw3sm', { covered: [], elements: [], updatedAt: Date.now() });
    saveCell(fpA, 'wtw3sn', { covered: [], elements: [], updatedAt: Date.now() });
    saveCell(fpB, 'wtw3sp', { covered: [], elements: [], updatedAt: Date.now() });
    expect(clearGeoDiskCache(fpA)).toBe(2);
    expect(listGeoCellFiles().length).toBe(1);
    expect(loadCell(fpA, 'wtw3sm')).toBeNull(); // 内存缓存同步清理
    expect(clearGeoDiskCache()).toBe(1);
    expect(listGeoCellFiles().length).toBe(0);
    expect(clearGeoDiskCache()).toBe(0); // 空目录幂等
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/geo_cache.test.ts --reporter=verbose`
Expected: 新 describe 3 用例 FAIL（`listGeoCellFiles is not a function`），既有用例 PASS。

- [ ] **Step 3: 在 `server/geo_cache_store.ts` 插入实现**

在 `geoCacheStats()` 函数结束（L506 `}`）之后、`// ═══ 磁盘缓存定期清扫` 段（L508）之前插入：

```ts
// ═══════════════════════════════════════
// 单元管理（admin 缓存可视化：列表/删除/清理）
// ═══════════════════════════════════════

export interface GeoCellMeta {
  fingerprint: string;
  cellKey: string;
  /** 文件 mtime（磁盘 TTL 判定基准） */
  mtimeMs: number;
  bytes: number;
  elements: number;
  /** covered 中带 partial 标记的矩形数（截断查询痕迹） */
  partials: number;
}

/**
 * 列出单元文件元信息（mtime 倒序）。调用 readCellFile 顺带惰性清理过期文件。
 * fingerprint 缺省返回全部分类；不存在的分类返回空数组。
 */
export function listGeoCellFiles(fingerprint?: string): GeoCellMeta[] {
  const root = geoCacheDir();
  const out: GeoCellMeta[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const fp of fs.readdirSync(root)) {
      if (fingerprint && fp !== fingerprint) continue;
      const fpDir = path.join(root, fp);
      if (!fs.statSync(fpDir).isDirectory()) continue;
      for (const name of fs.readdirSync(fpDir)) {
        if (!name.endsWith('.json')) continue;
        const p = path.join(fpDir, name);
        try {
          const st = fs.statSync(p);
          const cell = readCellFile(p); // 副作用：过期文件直接删除，不入列表
          if (!cell) continue;
          out.push({
            fingerprint: fp,
            cellKey: name.slice(0, -5),
            mtimeMs: st.mtimeMs,
            bytes: st.size,
            elements: cell.elements.length,
            partials: cell.covered.filter(r => r.partial).length,
          });
        } catch { /* 坏文件跳过 */ }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out;
}

/** 删除单个单元（磁盘文件 + 内存缓存条目）；文件不存在返回 false */
export function deleteCell(fingerprint: string, cellKey: string): boolean {
  cellMemCache.delete(`${fingerprint}:${cellKey}`);
  const p = cellFilePath(fingerprint, cellKey);
  try {
    if (!fs.existsSync(p)) return false;
    fs.unlinkSync(p);
    return true;
  } catch {
    return false;
  }
}

/** 清理磁盘单元（fingerprint 指定分类，缺省全量）；返回删除文件数，同步清理内存缓存 */
export function clearGeoDiskCache(fingerprint?: string): number {
  const root = geoCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    const fps = fingerprint ? [fingerprint] : fs.readdirSync(root);
    for (const fp of fps) {
      const fpDir = path.join(root, fp);
      if (!fs.statSync(fpDir).isDirectory()) continue;
      for (const name of fs.readdirSync(fpDir)) {
        if (!name.endsWith('.json')) continue;
        cellMemCache.delete(`${fp}:${name.slice(0, -5)}`);
        try {
          fs.unlinkSync(path.join(fpDir, name));
          removed++;
        } catch { /* 并发删除竞态：跳过 */ }
      }
      // 空分类目录回收
      try { if (fs.readdirSync(fpDir).length === 0) fs.rmdirSync(fpDir); } catch { /* 忽略 */ }
    }
    if (!fingerprint) {
      try { if (fs.readdirSync(root).length === 0) fs.rmdirSync(root); } catch { /* 忽略 */ }
    }
  } catch { /* 忽略 */ }
  return removed;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/geo_cache.test.ts --reporter=verbose`
Expected: 全部用例 PASS（含新 3 用例）。

- [ ] **Step 5: 提交**

```bash
git add server/geo_cache_store.ts tests/server/geo_cache.test.ts
git commit -m "feat(admin): geo_cache_store 单元列表/删除/分类清理"
```

---

### Task 4: tile_proxy.ts — 统计与磁盘清理

**Files:**
- Modify: `server/routes/tile_proxy.ts`（在 `sweepTileDiskCache`（L340 结束）之后、`// ═══ 瓦片抓取核心` 段（L348）之前插入新段）
- Test: `tests/server/tile_proxy.test.ts`

- [ ] **Step 1: 追加失败测试**

`tests/server/tile_proxy.test.ts` L10-15 import 增加两个函数：

```ts
import {
  tileProxyRouter,
  setTileOutboundForTest,
  setTileAmapKeysReaderForTest,
  clearTileProxyCache,
  tileCacheStats,
  clearTileDiskCache,
} from '../../server/routes/tile_proxy';
```

文件末尾追加：

```ts
describe('瓦片缓存统计与清理（admin 数据源）', () => {
  let tmpDir = '';
  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tile-admin-'));
    process.env.TILE_PROXY_CACHE_DIR = tmpDir;
  });
  afterEach(() => {
    delete process.env.TILE_PROXY_CACHE_DIR;
    if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const writeTile = (layer: string, z: number, x: number, y: number) => {
    const dir = path.join(tmpDir, layer, String(z), String(x));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, `${y}.png`), PNG_MAGIC);
  };

  it('tileCacheStats 按图层聚合文件/字节/缩放级', () => {
    writeTile('osm', 5, 12, 8);
    writeTile('osm', 5, 12, 9);
    writeTile('satellite', 3, 4, 2);
    const s = tileCacheStats();
    expect(s.files).toBe(3);
    expect(s.bytes).toBe(3 * PNG_MAGIC.length);
    const osm = s.layers.find(l => l.layer === 'osm')!;
    expect(osm.files).toBe(2);
    expect(osm.zoomLevels).toEqual(['5']);
    const sat = s.layers.find(l => l.layer === 'satellite')!;
    expect(sat.files).toBe(1);
    expect(sat.zoomLevels).toEqual(['3']);
  });

  it('clearTileDiskCache 按图层清理并返回删除数；层目录回收', () => {
    writeTile('osm', 5, 12, 8);
    writeTile('satellite', 3, 4, 2);
    expect(clearTileDiskCache('osm')).toBe(1);
    expect(tileCacheStats().files).toBe(1);
    expect(fs.existsSync(path.join(tmpDir, 'osm'))).toBe(false); // 空层目录已回收
    expect(clearTileDiskCache()).toBe(1);
    expect(tileCacheStats().files).toBe(0);
    expect(clearTileDiskCache()).toBe(0); // 幂等
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/tile_proxy.test.ts --reporter=verbose`
Expected: 新 describe 2 用例 FAIL（`tileCacheStats is not a function`），既有用例 PASS。

- [ ] **Step 3: 在 `server/routes/tile_proxy.ts` 插入实现**

在 `sweepTileDiskCache` 函数结束（L340 `}`）之后插入：

```ts
// ═══════════════════════════════════════
// 统计与清理（admin 缓存可视化数据源）
// ═══════════════════════════════════════

export interface TileLayerStats {
  layer: string;
  files: number;
  bytes: number;
  /** 存在的缩放级（升序数字字符串） */
  zoomLevels: string[];
}

/** 瓦片磁盘缓存统计（仅统计合法 .png，跳过非目录条目） */
export function tileCacheStats(): { layers: TileLayerStats[]; files: number; bytes: number } {
  const root = tileCacheDir();
  const layers: TileLayerStats[] = [];
  let files = 0, bytes = 0;
  try {
    if (!fs.existsSync(root)) return { layers, files, bytes };
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      const st: TileLayerStats = { layer, files: 0, bytes: 0, zoomLevels: [] };
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        st.zoomLevels.push(z);
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            try {
              const fst = fs.statSync(path.join(xDir, name));
              st.files++;
              st.bytes += fst.size;
            } catch { /* 并发删除竞态：跳过 */ }
          }
        }
      }
      st.zoomLevels.sort((a, b) => Number(a) - Number(b));
      if (st.files > 0) {
        files += st.files;
        bytes += st.bytes;
        layers.push(st);
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  return { layers, files, bytes };
}

/**
 * 清理瓦片磁盘缓存（layer 指定图层，缺省全量）；返回删除文件数。
 * 递归删除层目录下全部 .png，空目录自底向上回收（writeDiskTile 可随时重建）。
 */
export function clearTileDiskCache(layer?: string): number {
  const root = tileCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    const layers = layer ? [layer] : fs.readdirSync(root);
    for (const l of layers) {
      const layerDir = path.join(root, l);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      const stack: string[] = [layerDir];
      while (stack.length) {
        const dir = stack.pop()!;
        let entries: fs.Dirent[];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
        for (const ent of entries) {
          const p = path.join(dir, ent.name);
          if (ent.isDirectory()) stack.push(p);
          else if (ent.name.endsWith('.png')) {
            try { fs.unlinkSync(p); removed++; } catch { /* 忽略 */ }
          }
        }
      }
      try { fs.rmSync(layerDir, { recursive: true, force: true }); } catch { /* 忽略 */ }
    }
  } catch { /* 忽略 */ }
  return removed;
}
```

- [ ] **Step 4: 运行测试确认通过**

Run: `npx vitest run tests/server/tile_proxy.test.ts --reporter=verbose`
Expected: 全部用例 PASS（含新 2 用例）。

- [ ] **Step 5: 提交**

```bash
git add server/routes/tile_proxy.ts tests/server/tile_proxy.test.ts
git commit -m "feat(admin): tile_proxy 统计与磁盘清理"
```

---

### Task 5: admin.ts — 缓存管理端点 + api-catalog

**Files:**
- Modify: `server/routes/admin.ts`（import L31 附近；端点追加在 `geo-cache-stats` 端点 L814 之后；API_CATALOG L441 之后）
- Test: `tests/server/admin.test.ts`

- [ ] **Step 1: 追加失败测试**

`tests/server/admin.test.ts` import 区（L13-19 之后）增加：

```ts
import { saveCell, loadCell, setGeoCacheDirForTest, clearGeoCacheForTest, stopGeoSweepTimer } from '../../server/geo_cache_store';
import { createTtlCache, registerNamedCache } from '../../server/engine_cache';
```

文件末尾追加（`fs`/`os`/`path` 已 import）：

```ts
describe('缓存管理端点（R-CACHE）', () => {
  let tmpGeoDir = '';
  let tmpTileDir = '';
  beforeEach(() => {
    tmpGeoDir = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-geo-'));
    tmpTileDir = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-tile-'));
    clearGeoCacheForTest();
    setGeoCacheDirForTest(tmpGeoDir);
    process.env.TILE_PROXY_CACHE_DIR = tmpTileDir;
    saveCell('utfp12345678', 'wtw3sm', {
      covered: [],
      elements: [{ type: 'node', id: 1, lat: 31.2, lon: 121.4, tags: { amenity: 'school' } }],
      updatedAt: Date.now(),
    });
    const tileDir = path.join(tmpTileDir, 'osm', '5', '12');
    fs.mkdirSync(tileDir, { recursive: true });
    fs.writeFileSync(path.join(tileDir, '8.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  });
  afterEach(() => {
    clearGeoCacheForTest();
    stopGeoSweepTimer();
    delete process.env.TILE_PROXY_CACHE_DIR;
    if (tmpGeoDir && fs.existsSync(tmpGeoDir)) fs.rmSync(tmpGeoDir, { recursive: true, force: true });
    if (tmpTileDir && fs.existsSync(tmpTileDir)) fs.rmSync(tmpTileDir, { recursive: true, force: true });
  });

  it('GET /api/admin/cache-stats 返回命名缓存总览；POST clear 清空指定实例并审计', async () => {
    await withEnv(adminEnv(), async () => {
      const cache = createTtlCache<number>(5, 60_000);
      registerNamedCache('ut-admin-cache', cache);
      cache.set('k', 1);
      cache.get('k');
      await withServer(async base => {
        const list = await fetch(`${base}/api/admin/cache-stats`, {
          headers: { Authorization: 'Bearer test-admin-token-123' },
        });
        expect(list.status).toBe(200);
        const body = await list.json();
        const found = body.caches.find((c: { name: string }) => c.name === 'ut-admin-cache');
        expect(found).toBeDefined();
        expect(found.stats.hits).toBe(1);

        const clr = await fetch(`${base}/api/admin/cache/clear`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token-123' },
          body: JSON.stringify({ name: 'ut-admin-cache' }),
        });
        expect(clr.status).toBe(200);
        expect(cache.size()).toBe(0);

        const unknown = await fetch(`${base}/api/admin/cache/clear`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token-123' },
          body: JSON.stringify({ name: 'ut-no-such' }),
        });
        expect(unknown.status).toBe(404);
      });
    });
  });

  it('geo 单元查看/列表/删除/分类清理端点', async () => {
    await withEnv(adminEnv(), async () => {
      await withServer(async base => {
        const auth = { Authorization: 'Bearer test-admin-token-123' };
        // 列表
        const list = await fetch(`${base}/api/admin/geo-cells`, { headers: auth });
        expect(list.status).toBe(200);
        const lb = await list.json();
        expect(lb.cells.length).toBe(1);
        expect(lb.cells[0].cellKey).toBe('wtw3sm');
        // 内容
        const content = await fetch(`${base}/api/admin/geo-cells/content?fingerprint=utfp12345678&cellKey=wtw3sm`, { headers: auth });
        expect(content.status).toBe(200);
        const cb = await content.json();
        expect(cb.cell.elements[0].tags.amenity).toBe('school');
        // 404 分支
        const missing = await fetch(`${base}/api/admin/geo-cells/content?fingerprint=utfp12345678&cellKey=zzzzzz`, { headers: auth });
        expect(missing.status).toBe(404);
        // 删除
        const del = await fetch(`${base}/api/admin/geo-cells`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', ...auth },
          body: JSON.stringify({ fingerprint: 'utfp12345678', cellKey: 'wtw3sm' }),
        });
        expect(del.status).toBe(200);
        expect(loadCell('utfp12345678', 'wtw3sm')).toBeNull();
        const delAgain = await fetch(`${base}/api/admin/geo-cells`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', ...auth },
          body: JSON.stringify({ fingerprint: 'utfp12345678', cellKey: 'wtw3sm' }),
        });
        expect(delAgain.status).toBe(404);
      });
    });
  });

  it('tile 统计与清理端点', async () => {
    await withEnv(adminEnv(), async () => {
      await withServer(async base => {
        const auth = { Authorization: 'Bearer test-admin-token-123' };
        const stats = await fetch(`${base}/api/admin/tile-cache-stats`, { headers: auth });
        expect(stats.status).toBe(200);
        const sb = await stats.json();
        expect(sb.stats.files).toBe(1);
        expect(sb.stats.layers[0].layer).toBe('osm');
        const clr = await fetch(`${base}/api/admin/tile-cache?layer=osm`, { method: 'DELETE', headers: auth });
        expect(clr.status).toBe(200);
        const clrBody = await clr.json();
        expect(clrBody.removed).toBe(1);
        const after = await fetch(`${base}/api/admin/tile-cache-stats`, { headers: auth });
        expect((await after.json()).stats.files).toBe(0);
      });
    });
  });

  it('api-catalog 已登记缓存管理端点', async () => {
    await withEnv(adminEnv(), async () => {
      await withServer(async base => {
        const res = await fetch(`${base}/api/admin/api-catalog`, {
          headers: { Authorization: 'Bearer test-admin-token-123' },
        });
        const body = await res.json();
        const paths = body.endpoints.map((e: { path: string }) => e.path);
        expect(paths).toContain('/api/admin/cache-stats');
        expect(paths).toContain('/api/admin/geo-cells');
        expect(paths).toContain('/api/admin/tile-cache-stats');
      });
    });
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npx vitest run tests/server/admin.test.ts --reporter=verbose`
Expected: 新 describe 4 用例 FAIL（404 或 `caches is not a function`），既有用例 PASS。

- [ ] **Step 3: 修改 import（L31）**

L31 原文：

```ts
import { geoCacheStats } from '../geo_cache_store.ts';
```

改为：

```ts
import { geoCacheStats, listGeoCellFiles, deleteCell, clearGeoDiskCache, loadCell } from '../geo_cache_store.ts';
import { listNamedCaches, clearNamedCache } from '../engine_cache.ts';
import { tileCacheStats, clearTileDiskCache } from './tile_proxy.ts';
```

- [ ] **Step 4: API_CATALOG 登记新端点（L441 之后）**

在 L441 `geo-cache-stats` 行之后插入：

```ts
  { method: 'GET', path: '/api/admin/cache-stats', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '进程级内存 TTL 缓存总览（条目/上限/TTL/命中/未命中）' },
  { method: 'POST', path: '/api/admin/cache/clear', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '清空内存缓存（body.name 指定实例，缺省清全部）' },
  { method: 'GET', path: '/api/admin/tile-cache-stats', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '瓦片磁盘缓存统计（按图层文件数/字节/缩放级）' },
  { method: 'DELETE', path: '/api/admin/tile-cache', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '清理瓦片磁盘缓存（?layer= 指定图层，缺省全部；含内存瓦片缓存）' },
  { method: 'GET', path: '/api/admin/geo-cells', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '地理网格单元列表（?fingerprint= 分类过滤，mtime 倒序）' },
  { method: 'GET', path: '/api/admin/geo-cells/content', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '查看地理网格单元 JSON（?fingerprint=&cellKey=）' },
  { method: 'DELETE', path: '/api/admin/geo-cells', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '删除单个地理网格单元（body {fingerprint, cellKey}）' },
  { method: 'DELETE', path: '/api/admin/geo-cache', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '清理地理网格磁盘缓存（?fingerprint= 指定分类，缺省全部）' },
```

- [ ] **Step 5: 追加 8 个端点（`geo-cache-stats` 端点 L814 之后）**

在 `adminRouter.get('/api/admin/geo-cache-stats', ...)` 块（L812-814）之后插入：

```ts
// 进程级内存 TTL 缓存总览（命名注册表，见 engine_cache.ts）
adminRouter.get('/api/admin/cache-stats', (_req, res) => {
  res.json({ caches: listNamedCaches() });
});

// 清空内存缓存（body.name 指定实例；缺省清全部。命中统计保留，便于观测累计趋势）
adminRouter.post('/api/admin/cache/clear', (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name : '';
  const store = loadStore();
  if (name) {
    const ok = clearNamedCache(name);
    if (!ok) { res.status(404).json({ error: '未知缓存实例' }); return; }
    appendAudit(store, { action: 'clear-cache', target: name, detail: '清空内存缓存实例' });
  } else {
    for (const c of listNamedCaches()) clearNamedCache(c.name);
    appendAudit(store, { action: 'clear-cache', target: '*', detail: '清空全部内存缓存' });
  }
  saveStore(store);
  res.json({ ok: true });
});

// 瓦片磁盘缓存统计（按图层文件数/字节/缩放级）
adminRouter.get('/api/admin/tile-cache-stats', (_req, res) => {
  res.json({ stats: tileCacheStats() });
});

// 清理瓦片磁盘缓存（?layer= 指定图层；缺省全部。同时清内存瓦片缓存防脏读）
adminRouter.delete('/api/admin/tile-cache', (req, res) => {
  const layer = typeof req.query.layer === 'string' && req.query.layer ? req.query.layer : undefined;
  clearTileProxyCache();
  const removed = clearTileDiskCache(layer);
  const store = loadStore();
  appendAudit(store, { action: 'clear-tile-cache', target: layer ?? '*', detail: `删除瓦片缓存文件 ${removed} 个` });
  saveStore(store);
  res.json({ removed });
});

// 地理网格单元列表（?fingerprint= 分类过滤，mtime 倒序）
adminRouter.get('/api/admin/geo-cells', (req, res) => {
  const fingerprint = typeof req.query.fingerprint === 'string' && req.query.fingerprint ? req.query.fingerprint : undefined;
  const cells = listGeoCellFiles(fingerprint);
  res.json({ cells, total: cells.length });
});

// 查看地理网格单元 JSON（?fingerprint=&cellKey=）
adminRouter.get('/api/admin/geo-cells/content', (req, res) => {
  const fingerprint = typeof req.query.fingerprint === 'string' ? req.query.fingerprint : '';
  const cellKey = typeof req.query.cellKey === 'string' ? req.query.cellKey : '';
  if (!fingerprint || !cellKey) { res.status(400).json({ error: '缺少 fingerprint/cellKey' }); return; }
  const cell = loadCell(fingerprint, cellKey);
  if (!cell) { res.status(404).json({ error: '单元不存在或已过期' }); return; }
  res.json({ cell });
});

// 删除单个地理网格单元（body {fingerprint, cellKey}）
adminRouter.delete('/api/admin/geo-cells', (req, res) => {
  const fingerprint = typeof req.body?.fingerprint === 'string' ? req.body.fingerprint : '';
  const cellKey = typeof req.body?.cellKey === 'string' ? req.body.cellKey : '';
  if (!fingerprint || !cellKey) { res.status(400).json({ error: '缺少 fingerprint/cellKey' }); return; }
  const removed = deleteCell(fingerprint, cellKey);
  if (!removed) { res.status(404).json({ error: '单元不存在' }); return; }
  const store = loadStore();
  appendAudit(store, { action: 'delete-geo-cell', target: `${fingerprint}/${cellKey}`, detail: '删除地理网格单元' });
  saveStore(store);
  res.json({ ok: true });
});

// 清理地理网格磁盘缓存（?fingerprint= 指定分类；缺省全部）
adminRouter.delete('/api/admin/geo-cache', (req, res) => {
  const fingerprint = typeof req.query.fingerprint === 'string' && req.query.fingerprint ? req.query.fingerprint : undefined;
  const removed = clearGeoDiskCache(fingerprint);
  const store = loadStore();
  appendAudit(store, { action: 'clear-geo-cache', target: fingerprint ?? '*', detail: `删除地理网格缓存文件 ${removed} 个` });
  saveStore(store);
  res.json({ removed });
});
```

- [ ] **Step 6: 运行测试确认通过**

Run: `npx vitest run tests/server/admin.test.ts --reporter=verbose`
Expected: 全部用例 PASS（含新 4 用例）。

- [ ] **Step 7: 提交**

```bash
git add server/routes/admin.ts tests/server/admin.test.ts
git commit -m "feat(admin): 缓存管理端点与 api-catalog 登记"
```

---

### Task 6: shared.ts — 前端缓存类型

**Files:**
- Modify: `src/components/admin/shared.ts`（文件末尾追加类型）

- [ ] **Step 1: 追加类型（无测试，纯类型）**

在 `src/components/admin/shared.ts` 末尾追加：

```ts
// ─── R-CACHE 缓存管理类型（与 server/routes/admin.ts 返回结构对齐） ───

/** 内存 TTL 缓存实例总览（GET /api/admin/cache-stats → { caches }） */
export interface NamedCacheView {
  name: string;
  stats: { size: number; maxEntries: number; ttlMs: number; hits: number; misses: number };
}

/** 地理网格单元元信息（GET /api/admin/geo-cells → { cells }） */
export interface GeoCellView {
  fingerprint: string;
  cellKey: string;
  mtimeMs: number;
  bytes: number;
  elements: number;
  partials: number;
}

/** 瓦片图层统计（GET /api/admin/tile-cache-stats → { stats }） */
export interface TileLayerView {
  layer: string;
  files: number;
  bytes: number;
  zoomLevels: string[];
}

export interface TileCacheView {
  layers: TileLayerView[];
  files: number;
  bytes: number;
}
```

- [ ] **Step 2: 类型检查**

Run: `npm run typecheck`
Expected: 无新增错误。

- [ ] **Step 3: 提交**

```bash
git add src/components/admin/shared.ts
git commit -m "feat(admin): 缓存管理前端类型"
```

---

### Task 7: CacheTab.tsx — 四区块 UI

**Files:**
- Create: `src/components/admin/CacheTab.tsx`（新建，~300 行）

- [ ] **Step 1: 新建组件文件**

```tsx
/**
 * 后台管理 — 缓存管理 Tab
 *
 * 四区块：① 进程内存 TTL 缓存（总览/清空）；② 地理网格磁盘缓存（统计/单元列表/查看/删除/清理）；
 * ③ 瓦片磁盘缓存（统计/按层清理）；④ 浏览器端缓存说明（服务端不可见，静态清单）。
 * 数据源：/api/admin/cache-stats、/api/admin/geo-cache-stats、/api/admin/geo-cells、
 *        /api/admin/geo-cells/content、/api/admin/tile-cache-stats 及对应写端点。
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  Cpu, Database, MapPinned, HardDrive, RefreshCw, Loader2, Trash2, Eye, X,
} from 'lucide-react';
import {
  useAdminToken, adminFetch, box, boxStyle, btnCls, dangerBtnCls, inputCls,
  type NamedCacheView, type GeoCellView, type TileCacheView,
} from './shared';

interface GeoStatsView {
  requests: number;
  hits: number;
  outbound: number;
  cells: number;
  elements: number;
  partialCells: number;
  diskBytes: number;
  categories: Record<string, { cells: number; elements: number }>;
}

const fmtBytes = (n: number) =>
  n >= 1024 * 1024 ? `${(n / (1024 * 1024)).toFixed(1)} MB`
    : n >= 1024 ? `${(n / 1024).toFixed(1)} KB` : `${n} B`;
const fmtMs = (n: number) => `${(n / 60000).toFixed(0)} 分钟`;
const fmtTime = (n: number) => new Date(n).toLocaleString('zh-CN', { hour12: false });

const CacheTab: React.FC = () => {
  const token = useAdminToken();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [caches, setCaches] = useState<NamedCacheView[]>([]);
  const [geo, setGeo] = useState<GeoStatsView | null>(null);
  const [cells, setCells] = useState<GeoCellView[]>([]);
  const [fp, setFp] = useState('');
  const [viewJson, setViewJson] = useState<{ fingerprint: string; cellKey: string; body: string } | null>(null);
  const [tile, setTile] = useState<TileCacheView | null>(null);

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  const load = useCallback(() => wrap(async () => {
    const [c, g, t] = await Promise.all([
      adminFetch('/api/admin/cache-stats', token),
      adminFetch('/api/admin/geo-cache-stats', token),
      adminFetch('/api/admin/tile-cache-stats', token),
    ]);
    setCaches(c.caches ?? []);
    setGeo(g.stats ?? null);
    setTile(t.stats ?? null);
  }), [token, wrap]);

  const loadCells = useCallback(() => wrap(async () => {
    const q = fp ? `?fingerprint=${encodeURIComponent(fp)}` : '';
    const b = await adminFetch(`/api/admin/geo-cells${q}`, token);
    setCells(b.cells ?? []);
  }), [token, wrap, fp]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadCells(); }, [loadCells]);

  const clearCache = (name: string) => wrap(async () => {
    await adminFetch('/api/admin/cache/clear', token, { method: 'POST', body: JSON.stringify({ name }) });
    await load();
  }, `已清空内存缓存 ${name}`);

  const clearAllCaches = () => wrap(async () => {
    await adminFetch('/api/admin/cache/clear', token, { method: 'POST', body: JSON.stringify({}) });
    await load();
  }, '已清空全部内存缓存');

  const deleteCell = (cell: GeoCellView) => wrap(async () => {
    await adminFetch('/api/admin/geo-cells', token, {
      method: 'DELETE', body: JSON.stringify({ fingerprint: cell.fingerprint, cellKey: cell.cellKey }),
    });
    await Promise.all([load(), loadCells()]);
  }, `已删除单元 ${cell.fingerprint}/${cell.cellKey}`);

  const viewCell = (cell: GeoCellView) => wrap(async () => {
    const b = await adminFetch(
      `/api/admin/geo-cells/content?fingerprint=${encodeURIComponent(cell.fingerprint)}&cellKey=${encodeURIComponent(cell.cellKey)}`,
      token,
    );
    setViewJson({ fingerprint: cell.fingerprint, cellKey: cell.cellKey, body: JSON.stringify(b.cell, null, 2) });
  });

  const clearGeo = (fingerprint: string) => wrap(async () => {
    const q = fingerprint ? `?fingerprint=${encodeURIComponent(fingerprint)}` : '';
    await adminFetch(`/api/admin/geo-cache${q}`, token, { method: 'DELETE' });
    await Promise.all([load(), loadCells()]);
  }, fingerprint ? `已清理地理缓存分类 ${fingerprint}` : '已清理全部地理网格缓存');

  const clearTile = (layer: string) => wrap(async () => {
    const q = layer ? `?layer=${encodeURIComponent(layer)}` : '';
    await adminFetch(`/api/admin/tile-cache${q}`, token, { method: 'DELETE' });
    await load();
  }, layer ? `已清理瓦片缓存 ${layer}` : '已清理全部瓦片缓存');

  const geoFps = geo ? Object.keys(geo.categories) : [];
  const cellRow = (c: GeoCellView) => (
    <tr key={`${c.fingerprint}/${c.cellKey}`} className="border-t border-theme/40">
      <td className="px-2 py-1.5 text-[11px] font-mono text-slate-300">{c.fingerprint}</td>
      <td className="px-2 py-1.5 text-[11px] font-mono text-slate-300">{c.cellKey}</td>
      <td className="px-2 py-1.5 text-[11px] text-slate-400">{c.elements}</td>
      <td className="px-2 py-1.5 text-[11px] text-slate-400">{c.partials}</td>
      <td className="px-2 py-1.5 text-[11px] text-slate-500">{fmtBytes(c.bytes)}</td>
      <td className="px-2 py-1.5 text-[11px] text-slate-500">{fmtTime(c.mtimeMs)}</td>
      <td className="px-2 py-1.5">
        <div className="flex gap-1">
          <button onClick={() => viewCell(c)} disabled={busy} className="px-2 py-1 rounded text-[10px] bg-theme-inset border border-theme text-slate-300 hover:text-amber-300 cursor-pointer inline-flex items-center gap-1">
            <Eye className="w-3 h-3" /> 查看
          </button>
          <button onClick={() => deleteCell(c)} disabled={busy} className={dangerBtnCls + ' !px-2 !py-1 text-[10px]'}>
            <Trash2 className="w-3 h-3" /> 删除
          </button>
        </div>
      </td>
    </tr>
  );

  return (
    <div className="space-y-4">
      {msg && <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>}

      {/* ① 进程内存 TTL 缓存 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <Cpu className="w-3.5 h-3.5 text-amber-400" /> 内存 TTL 缓存（进程级）
          </div>
          <div className="flex gap-1.5">
            <button onClick={loadAll} disabled={busy} className={btnCls}>
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />} 刷新
            </button>
            <button onClick={clearAllCaches} disabled={busy} className={dangerBtnCls}>全部清空</button>
          </div>
        </div>
        {caches.length === 0 ? (
          <div className="text-[11px] text-slate-500">无已注册缓存实例（或后端未启动/未配置 ADMIN_TOKEN）。</div>
        ) : (
          <table className="w-full text-left">
            <thead>
              <tr className="text-[10px] text-slate-500">
                <th className="px-2 py-1">实例</th><th className="px-2 py-1">条目/上限</th>
                <th className="px-2 py-1">TTL</th><th className="px-2 py-1">命中</th>
                <th className="px-2 py-1">未命中</th><th className="px-2 py-1">操作</th>
              </tr>
            </thead>
            <tbody>
              {caches.map(c => (
                <tr key={c.name} className="border-t border-theme/40">
                  <td className="px-2 py-1.5 text-[11px] font-mono text-slate-300">{c.name}</td>
                  <td className="px-2 py-1.5 text-[11px] text-slate-400">{c.stats.size}/{c.stats.maxEntries}</td>
                  <td className="px-2 py-1.5 text-[11px] text-slate-500">{fmtMs(c.stats.ttlMs)}</td>
                  <td className="px-2 py-1.5 text-[11px] text-green-400">{c.stats.hits}</td>
                  <td className="px-2 py-1.5 text-[11px] text-amber-300">{c.stats.misses}</td>
                  <td className="px-2 py-1.5">
                    <button onClick={() => clearCache(c.name)} disabled={busy} className={dangerBtnCls + ' !px-2 !py-1 text-[10px]'}>
                      <Trash2 className="w-3 h-3" /> 清空
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="text-[10px] text-slate-600">命中统计为进程启动以来累计值，清空缓存不影响统计。</div>
      </div>

      {/* ② 地理网格磁盘缓存 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <MapPinned className="w-3.5 h-3.5 text-amber-400" /> 地理网格缓存（磁盘）
          </div>
          <div className="flex items-center gap-1.5">
            <select value={fp} onChange={e => setFp(e.target.value)} className={inputCls}>
              <option value="">全部分类（{geoFps.length}）</option>
              {geoFps.map(f => (
                <option key={f} value={f}>{f}（{geo.categories[f].cells} 单元）</option>
              ))}
            </select>
            <button onClick={clearGeo(fp)} disabled={busy} className={dangerBtnCls}>清理{fp ? '该分类' : '全部'}</button>
          </div>
        </div>
        {geo && (
          <div className="grid grid-cols-4 md:grid-cols-8 gap-2 text-center">
            {[
              ['请求', geo.requests], ['命中', geo.hits], ['出站', geo.outbound],
              ['单元', geo.cells], ['要素', geo.elements], ['截断', geo.partialCells],
              ['磁盘', fmtBytes(geo.diskBytes)], ['分类', geoFps.length],
            ].map(([label, v]) => (
              <div key={String(label)} className="rounded-lg bg-theme-inset/60 border border-theme/60 px-2 py-1.5">
                <div className="text-sm font-bold text-amber-300">{String(v)}</div>
                <div className="text-[10px] text-slate-500">{label}</div>
              </div>
            ))}
          </div>
        )}
        {cells.length === 0 ? (
          <div className="text-[11px] text-slate-500">当前{fp ? '分类' : ''}无缓存单元。</div>
        ) : (
          <div className="max-h-64 overflow-auto rounded-lg border border-theme/50">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-[#141432]">
                <tr className="text-[10px] text-slate-500">
                  <th className="px-2 py-1">分类指纹</th><th className="px-2 py-1">单元 geohash</th>
                  <th className="px-2 py-1">要素</th><th className="px-2 py-1">截断</th>
                  <th className="px-2 py-1">大小</th><th className="px-2 py-1">写入时间</th>
                  <th className="px-2 py-1">操作</th>
                </tr>
              </thead>
              <tbody>{cells.map(cellRow)}</tbody>
            </table>
          </div>
        )}
      </div>

      {/* ③ 瓦片磁盘缓存 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
            <HardDrive className="w-3.5 h-3.5 text-amber-400" /> 瓦片磁盘缓存
          </div>
          <button onClick={clearTile('')} disabled={busy} className={dangerBtnCls}>全部清理</button>
        </div>
        {!tile ? (
          <div className="text-[11px] text-slate-500">加载中…</div>
        ) : tile.layers.length === 0 ? (
          <div className="text-[11px] text-slate-500">无瓦片缓存（TTL 24h，每小时自动清扫）。</div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-2">
                <div className="text-sm font-bold text-amber-300">{tile.files}</div>
                <div className="text-[10px] text-slate-500">文件总数</div>
              </div>
              <div className="rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-2">
                <div className="text-sm font-bold text-amber-300">{fmtBytes(tile.bytes)}</div>
                <div className="text-[10px] text-slate-500">占用磁盘</div>
              </div>
            </div>
            <table className="w-full text-left">
              <thead>
                <tr className="text-[10px] text-slate-500">
                  <th className="px-2 py-1">图层</th><th className="px-2 py-1">文件</th>
                  <th className="px-2 py-1">字节</th><th className="px-2 py-1">缩放级</th>
                  <th className="px-2 py-1">操作</th>
                </tr>
              </thead>
              <tbody>
                {tile.layers.map(l => (
                  <tr key={l.layer} className="border-t border-theme/40">
                    <td className="px-2 py-1.5 text-[11px] font-mono text-slate-300">{l.layer}</td>
                    <td className="px-2 py-1.5 text-[11px] text-slate-400">{l.files}</td>
                    <td className="px-2 py-1.5 text-[11px] text-slate-500">{fmtBytes(l.bytes)}</td>
                    <td className="px-2 py-1.5 text-[11px] text-slate-500">{l.zoomLevels.join(', ') || '-'}</td>
                    <td className="px-2 py-1.5">
                      <button onClick={clearTile(l.layer)} disabled={busy} className={dangerBtnCls + ' !px-2 !py-1 text-[10px]'}>
                        <Trash2 className="w-3 h-3" /> 清理
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      {/* ④ 浏览器端缓存说明 */}
      <div className={box} style={boxStyle}>
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-200">
          <Database className="w-3.5 h-3.5 text-amber-400" /> 浏览器端缓存（本机，服务端不可见）
        </div>
        <ul className="space-y-1 text-[11px] text-slate-400 list-disc list-inside">
          <li>计算缓存：IndexedDB <span className="font-mono text-slate-300">xmsy_cache</span> / <span className="font-mono text-slate-300">computed_data</span>（前端三层缓存，最多 500 条 / 7 天）。</li>
          <li>高程瓦片：IndexedDB <span className="font-mono text-slate-300">fengshui-dem-cache</span>（Copernicus DEM，200MB / 30 天）。</li>
          <li>地图瓦片：浏览器 HTTP 缓存（OSM / 高德 / 腾讯，随请求重新校验）。</li>
          <li>运行日志：localStorage <span className="font-mono text-slate-300">xmsy_log_*</span>（滚动保留）。</li>
          <li>清理入口：用户侧「设置 → 清除本地缓存」（本面板仅作说明，无权限直改浏览器存储）。</li>
        </ul>
      </div>

      {/* 单元 JSON 查看弹层 */}
      {viewJson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60" onClick={() => setViewJson(null)}>
          <div className="w-[min(720px,92vw)] max-h-[80vh] flex flex-col rounded-xl bg-[#141432] border border-theme/60" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-theme/40">
              <span className="text-xs font-medium text-slate-200 font-mono">{viewJson.fingerprint}/{viewJson.cellKey}.json</span>
              <button onClick={() => setViewJson(null)} className="text-slate-400 hover:text-slate-200 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <pre className="flex-1 overflow-auto p-4 text-[11px] font-mono text-slate-300 whitespace-pre">{viewJson.body}</pre>
          </div>
        </div>
      )}
    </div>
  );
};

export default CacheTab;
```

注意：`loadAll` 在 JSX 中被引用（`onClick={loadAll}`），但定义的是 `load`。将 Step 1 代码中「刷新」按钮的 `onClick={load}` 保持为 `load`（上面代码已是 `load`），全文一致即可。

- [ ] **Step 2: 类型检查**

Run: `npm run typecheck`
Expected: 无新增错误（CacheTab.tsx 编译通过）。

- [ ] **Step 3: 提交**

```bash
git add src/components/admin/CacheTab.tsx
git commit -m "feat(admin): CacheTab 四区块缓存管理 UI"
```

---

### Task 8: AdminPanel.tsx — 注册缓存 Tab

**Files:**
- Modify: `src/components/admin/AdminPanel.tsx`（L10-12 图标 import、L15-22 lazy、L24 TabId、L26-35 TABS、L113-122 渲染）

- [ ] **Step 1: 修改图标 import（L10-12）**

原文：

```tsx
import {
  ShieldAlert, LayoutDashboard, Users, Ticket, Boxes, Braces, ScrollText, Settings2, Loader2, UserSearch,
} from 'lucide-react';
```

改为：

```tsx
import {
  ShieldAlert, LayoutDashboard, Users, Ticket, Boxes, Braces, ScrollText, Settings2, Loader2, UserSearch, DatabaseZap,
} from 'lucide-react';
```

- [ ] **Step 2: 新增 lazy import（L22 后）**

在 `const ProfileTab = React.lazy(...)` 之后追加：

```tsx
const CacheTab = React.lazy(() => import('./CacheTab'));
```

- [ ] **Step 3: 扩展 TabId（L24）**

原文：

```tsx
type TabId = 'overview' | 'users' | 'codes' | 'modules' | 'api' | 'logs' | 'settings' | 'profile';
```

改为：

```tsx
type TabId = 'overview' | 'users' | 'codes' | 'modules' | 'api' | 'logs' | 'profile' | 'caches' | 'settings';
```

- [ ] **Step 4: TABS 数组插入（L33 profile 行后）**

在 `{ id: 'profile', label: '用户画像', ... },` 之后追加：

```tsx
  { id: 'caches', label: '缓存管理', icon: <DatabaseZap className="w-3.5 h-3.5" /> },
```

- [ ] **Step 5: 渲染分支插入（L120 profile 行后）**

在 `{tab === 'profile' && <ProfileTab />}` 之后追加：

```tsx
        {tab === 'caches' && <CacheTab />}
```

- [ ] **Step 6: 类型检查 + 构建**

Run: `npm run typecheck`
Expected: 无新增错误。

- [ ] **Step 7: 提交**

```bash
git add src/components/admin/AdminPanel.tsx
git commit -m "feat(admin): 注册缓存管理 Tab"
```

---

### Task 9: 全量校验

**Files:**
- 无代码改动（仅验证）

- [ ] **Step 1: 全量 typecheck**

Run: `npm run typecheck`
Expected: 0 error。

- [ ] **Step 2: 相关测试全量**

Run: `npx vitest run tests/server/engine_cache.test.ts tests/server/geo_cache.test.ts tests/server/tile_proxy.test.ts tests/server/admin.test.ts --reporter=verbose`
Expected: 4 个测试文件全部 PASS（engine_cache 8、geo_cache 既有 + 新 3、tile_proxy 既有 + 新 2、admin 既有 + 新 4）。

- [ ] **Step 3: 前端构建冒烟**

Run: `npx vite build`（或项目现有 build 脚本）
Expected: 构建成功，无类型/打包错误。

- [ ] **Step 4: 提交（如有验证修复）**

```bash
git add -A
git commit -m "chore: 缓存可视化全量校验修复"
```

---

## 验证路径（手工冒烟）

1. 启动服务端（需配置 `ADMIN_TOKEN`）：`npm run dev`（或现有启动脚本）。
2. 打开 `#/admin` → 登录（直配令牌或账号密码）。
3. 「缓存管理」Tab：
   - ① 应显示 3 行内存缓存（auditSnapshotCache / engineResultCache / baseChartCache）及命中/未命中计数；点「清空」后条目归零、统计保留。
   - ② 触发一次地图查询后，地理网格区块应出现分类与单元列表；「查看」弹出单元 JSON；「删除」移除单单元；「清理」按分类/全部清空。
   - ③ 瓦片区显示图层统计；「清理」后文件数归零。
4. 「操作日志」Tab 应出现 clear-cache / clear-tile-cache / delete-geo-cell / clear-geo-cache 审计记录。

## 边界与注意

- 端点全部挂在 `adminRouter` 下，受 `adminGuard` 保护；`ADMIN_TOKEN` 与会话令牌均未配置时整条路由 404（沿用现状，无需改动）。
- `clear()` 命中计数不清零是刻意设计（进程级累计观测），测试已固化该语义。
- 命名注册表为模块级全局 Map：vitest 每文件独立 worker，测试间不串扰；同一文件内用 `ut-` 前缀 + afterEach 清理。
- `readCellFile` 有惰性删除过期文件的副作用，`listGeoCellFiles` 复用属预期（与 `geoCacheStats` 一致）。
- `clearTileDiskCache` 仅删磁盘；内存瓦片缓存由 admin 端点同步调用 `clearTileProxyCache()` 防脏读。
