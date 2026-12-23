# 后台缓存管理可视化面板 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在后台管理面板新增「缓存与存储」Tab，为管理员提供服务端缓存/存储的可视化查看与编辑能力（缓存可查看+删除/清空，数据文件只读查看，客户端缓存静态展示+清理指引）。

**Architecture:** 三层实现——① 各缓存模块（geo_cache_store / tile_proxy / dem_proxy / engine_cache）增补统计-枚举-删除的纯函数导出；② 新建 `server/cache_admin.ts` 注册式聚合层，将磁盘缓存、内存缓存、数据文件、计数器统一为 `StorageSection` 概览 + 条目枚举/详情/删除/清空/清理过期的纯逻辑 API；③ `adminRouter` 暴露 6 个 `/api/admin/cache/*` 端点（写操作走 appendAudit+saveStore 审计），前端新增 `CachesTab.tsx` 渲染三区卡片与条目列表。数据文件区只读（删除/清空返回 403），客户端浏览器缓存服务端无法操作，仅静态展示。

**Tech Stack:** Express（adminRouter）/ TypeScript（Node 端 .ts 后缀 import）/ React 19 + lucide-react / vitest / tsc --noEmit / vite build。

**前置盘点（已完成，报告见 [docs/cache_storage_inventory.md](../../cache_storage_inventory.md)）：**
- 服务端磁盘缓存：`server/data/geo_cache`（Overpass 单元 JSON，24h TTL/512MB 预算）、`server/data/tile_cache`（瓦片 PNG，24h TTL）、`server/data/dem_cache`（高程网格 JSON，30 天 TTL）
- 服务端内存 TTL 缓存：根目录 `server.ts` 三实例 `engineResultCache` / `baseChartCache` / `auditSnapshotCache`（各 50 条/10min，`createTtlCache` 工厂）
- 进程内计数器：`verify_codes.ts` `verifyCodeCount()`（10min 自动过期，仅计数）
- 数据文件（只读）：license_data.json / config.json / knowledge_base.json / case_library.json / chat_log-YYYYMMDD.jsonl / user_activity-YYYYMMDD.jsonl / user_profiles.json
- 客户端缓存（服务端不可操作，静态展示）：IndexedDB `xmsy_cache`/`fengshui-dem-cache`、localStorage `fs_osm_*`、sessionStorage 对话与审计

---

## File Structure

**新建：**
- `server/cache_admin.ts` — 缓存管理聚合层（注册表 + 概览/枚举/详情/删除/清空/清扫纯逻辑）
- `src/components/admin/CachesTab.tsx` — 缓存管理 Tab 界面
- `tests/server/cache_admin.test.ts` — 聚合层 + admin 端点全链路测试

**修改：**
- `server/engine_cache.ts` — TtlCache 接口扩展 `keys()` / `delete(key)`（Task 1）
- `server/geo_cache_store.ts` — 增补 `listGeoCacheCells` / `deleteGeoCacheCell` / `geoMemCacheStats` / `clearGeoMemCache` / `clearGeoDiskCache`（Task 2）
- `server/routes/tile_proxy.ts` — 增补 `tileMemCacheStats` / `clearTileMemCaches` / `tileDiskStats` / `clearTileDiskCache`（Task 3）
- `server/routes/dem_proxy.ts` — 增补 `demCacheStats` / `listDemCacheEntries` / `deleteDemCacheEntry` / `clearDemMemState` / `clearDemDiskCache`（Task 4）
- `server/routes/admin.ts` — 6 个 `/api/admin/cache/*` 端点 + API_CATALOG 6 行 + import（Task 6）
- `server.ts` — 启动前注册 3 条内存缓存（Task 7）
- `src/components/admin/AdminPanel.tsx` — TABS 追加「缓存与存储」Tab + lazy import + 渲染分支（Task 8）
- `tests/server/engine_cache.test.ts` — 追加 keys/delete 两个用例（Task 1）

**依赖关系：** Task 1→5（engine_cache 扩展是 cache_admin 的 mem 区前置）；Task 2/3/4→5（磁盘缓存导出是聚合层前置）；Task 5→6/7（聚合层是端点与注册的前置）；Task 6→8（后端端点先于前端调用）；Task 9 依赖 Task 1-7 全部完成。

---

### Task 1: TtlCache 扩展 keys()/delete() + 测试

**Files:**
- Modify: `server/engine_cache.ts:16-46`
- Test: `tests/server/engine_cache.test.ts:51`（describe 末尾追加）

TtlCache 接口目前只有 get/set/clear/size，缓存面板枚举/删除内存条目需要 keys() 与 delete(key)。向后兼容（新增方法不破坏既有实现与调用方）。

- [ ] **Step 1: 写失败测试**

在 `tests/server/engine_cache.test.ts` 的 `describe('createTtlCache（B3.1）', () => { ... });` 闭合花括号前（即最后一个 `it('不同 key 互不干扰', ...)` 用例之后、第 50 行 `});` 之前）追加两个用例：

```ts
  it('keys 返回全部 key 快照（clear 后为空）', () => {
    const cache = createTtlCache<number>(10, 60000);
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.keys().sort()).toEqual(['a', 'b']);
    cache.clear();
    expect(cache.keys()).toEqual([]);
  });

  it('delete 命中返回 true 且移除条目，未命中返回 false', () => {
    const cache = createTtlCache<number>(10, 60000);
    cache.set('a', 1);
    expect(cache.delete('a')).toBe(true);
    expect(cache.get('a')).toBeNull();
    expect(cache.size()).toBe(0);
    expect(cache.delete('missing')).toBe(false);
  });
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run tests/server/engine_cache.test.ts`
Expected: FAIL — `cache.keys is not a function` / `cache.delete is not a function`

- [ ] **Step 3: 实现扩展**

修改 `server/engine_cache.ts`：

1) 接口追加两个方法（`export interface TtlCache<T>` 内，`size(): number;` 之后）：

```ts
  /** 全部 key 快照（缓存管理面板枚举用） */
  keys(): string[];
  /** 删除指定 key；返回是否命中 */
  delete(key: string): boolean;
```

2) `createTtlCache` 返回对象追加两个方法（`size(): number { return map.size; },` 之后）：

```ts
    keys(): string[] {
      return [...map.keys()];
    },
    delete(key: string): boolean {
      return map.delete(key);
    },
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run tests/server/engine_cache.test.ts`
Expected: PASS — 7 个用例全绿（原 5 + 新 2）

- [ ] **Step 5: 提交**

```bash
git add server/engine_cache.ts tests/server/engine_cache.test.ts
git commit -m "feat(cache): TtlCache 扩展 keys/delete 供缓存管理面板枚举与删除"
```

---

### Task 2: geo_cache_store.ts 增补统计/枚举/删除导出

**Files:**
- Modify: `server/geo_cache_store.ts`（在 `geoCacheStats()` 结束（L506）与「磁盘缓存定期清扫」注释段（L508）之间插入）

为磁盘缓存区（geo）提供概览统计、条目枚举、单条删除、内存/磁盘清空能力。复用既有 `cellFilePath`（L147）/ `cellMemCache`（L160）/ `geoCacheDir()`（L140）。

- [ ] **Step 1: 实现导出函数（本 Task 无独立测试文件，由 Task 9 的 cache_admin.test.ts 全链路覆盖；Step 2 用 tsc 校验语法）**

在 `server/geo_cache_store.ts` 的 `geoCacheStats()` 函数结束后插入以下代码：

```ts
// ═══════════════════════════════════════
// 缓存管理面板（概览统计 / 条目枚举 / 单条删除 / 整区清空）
// ═══════════════════════════════════════

/** 磁盘单元条目元数据（缓存管理面板枚举用） */
export interface GeoCacheEntryMeta {
  fingerprint: string;
  cellKey: string;
  bytes: number;
  mtimeMs: number;
}

/** 枚举磁盘单元（mtime 新→旧，limit 截断；供缓存管理面板） */
export function listGeoCacheCells(limit = 1000): GeoCacheEntryMeta[] {
  const root = geoCacheDir();
  const out: GeoCacheEntryMeta[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const fp of fs.readdirSync(root)) {
      const fpDir = path.join(root, fp);
      if (!fs.statSync(fpDir).isDirectory()) continue;
      for (const name of fs.readdirSync(fpDir)) {
        if (!name.endsWith('.json')) continue;
        const p = path.join(fpDir, name);
        try {
          const st = fs.statSync(p);
          out.push({ fingerprint: fp, cellKey: name.replace(/\.json$/, ''), bytes: st.size, mtimeMs: st.mtimeMs });
        } catch { /* 并发删除等竞态：跳过 */ }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out.slice(0, limit);
}

/** 删除单个单元（磁盘 + 内存缓存同步清除）；返回是否命中任一 */
export function deleteGeoCacheCell(fingerprint: string, cellKey: string): boolean {
  const memHit = cellMemCache.delete(`${fingerprint}:${cellKey}`);
  let fileHit = false;
  try {
    const p = cellFilePath(fingerprint, cellKey);
    if (fs.existsSync(p)) { fs.unlinkSync(p); fileHit = true; }
  } catch { /* 忽略 */ }
  return memHit || fileHit;
}

/** 单元内存缓存统计 */
export function geoMemCacheStats(): { entries: number; max: number; ttlMs: number } {
  return { entries: cellMemCache.size, max: MEM_CACHE_MAX, ttlMs: MEM_CACHE_TTL };
}

/** 清空单元内存缓存（不动磁盘） */
export function clearGeoMemCache(): void {
  cellMemCache.clear();
}

/** 清空磁盘单元缓存（无视 TTL/SWEEP_MAX_FILES 上限）；返回删除文件数 */
export function clearGeoDiskCache(): number {
  const root = geoCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    for (const fp of fs.readdirSync(root)) {
      const fpDir = path.join(root, fp);
      if (!fs.statSync(fpDir).isDirectory()) continue;
      for (const name of fs.readdirSync(fpDir)) {
        if (!name.endsWith('.json')) continue;
        try { fs.unlinkSync(path.join(fpDir, name)); removed++; } catch { /* 忽略 */ }
      }
      // 空目录回收
      try { if (fs.readdirSync(fpDir).length === 0) fs.rmdirSync(fpDir); } catch { /* 忽略 */ }
    }
  } catch { /* 目录不可读 */ }
  cellMemCache.clear(); // 磁盘清空后内存残留无意义，一并清除
  return removed;
}
```

- [ ] **Step 2: tsc 校验**

Run: `npx tsc --noEmit`
Expected: EXIT=0（若报告 geo_cache_store.ts 既有无关错误，确认非本 Task 新增后继续，最终 Task 10 统一回归）

- [ ] **Step 3: 提交**

```bash
git add server/geo_cache_store.ts
git commit -m "feat(cache): geo 缓存增补统计/枚举/删除导出供管理面板"
```

---

### Task 3: tile_proxy.ts 增补统计/清空导出

**Files:**
- Modify: `server/routes/tile_proxy.ts`（在 `sweepTileDiskCache()` 结束（L340）与定时器注册 `const sweepTimer = ...`（L342）之间插入）

瓦片区同时有内存缓存（tileMemCache L225 / geocodeCache L226，两表共享 MEM_CACHE_MAX=1000）与磁盘缓存（`{tile_cache_dir}/{layer}/{z}/{x}/{y}.png`）。**内存缓存 key 格式为 `` `${layer}:${z}/${x}/${y}` ``（见 getTile L487），磁盘枚举/删除复用同一 key 以同步清除内存。** 复用既有 `tileCacheDir()`（L44）/ `tileMemCache` / `geocodeCache` / `diskTilePath`（L258）。

- [ ] **Step 1: 实现导出函数（由 Task 9 全链路测试覆盖；Step 2 用 tsc 校验语法）**

在 `sweepTileDiskCache` 函数结束的 `return removed;\n}` 之后、`// 定时兜底清扫（unref 不阻塞进程退出）` 注释之前插入：

```ts
// ═══════════════════════════════════════
// 缓存管理面板（内存统计 / 内存清空 / 磁盘统计 / 磁盘清空）
// ═══════════════════════════════════════

/** 内存缓存统计（瓦片 + geocode 两表，共享 LRU 上限） */
export function tileMemCacheStats(): { tileEntries: number; geocodeEntries: number; max: number } {
  return { tileEntries: tileMemCache.size, geocodeEntries: geocodeCache.size, max: MEM_CACHE_MAX };
}

/** 清空内存缓存（瓦片 + geocode；不动磁盘） */
export function clearTileMemCaches(): void {
  tileMemCache.clear();
  geocodeCache.clear();
}

/** 磁盘瓦片缓存统计（递归遍历：文件数 + 总字节） */
export function tileDiskStats(): { files: number; bytes: number } {
  const root = tileCacheDir();
  const out = { files: 0, bytes: 0 };
  if (!fs.existsSync(root)) return out;
  try {
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            try {
              const st = fs.statSync(path.join(xDir, name));
              out.files++;
              out.bytes += st.size;
            } catch { /* 并发删除等竞态：跳过 */ }
          }
        }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  return out;
}

/** 枚举磁盘瓦片（mtime 新→旧，limit 截断；key 复用内存缓存格式 `` `${layer}:${z}/${x}/${y}` ``） */
export function listTileDiskEntries(limit = 1000): { key: string; bytes: number; mtimeMs: number }[] {
  const root = tileCacheDir();
  const out: { key: string; bytes: number; mtimeMs: number }[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            try {
              const st = fs.statSync(path.join(xDir, name));
              out.push({
                key: `${layer}:${z}/${x}/${name.replace(/\.png$/, '')}`,
                bytes: st.size,
                mtimeMs: st.mtimeMs,
              });
            } catch { /* 并发删除等竞态：跳过 */ }
          }
        }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out.slice(0, limit);
}

/** 删除单个瓦片（key 格式 `` `${layer}:${z}/${x}/${y}` ``，磁盘 + 内存同步清除）；返回是否命中 */
export function deleteTileDiskEntry(key: string): boolean {
  const idx = key.indexOf(':');
  if (idx <= 0) return false;
  const layer = key.slice(0, idx) as TileLayer;
  const [z, x, y] = key.slice(idx + 1).split('/').map(Number);
  if (!Number.isInteger(z) || !Number.isInteger(x) || !Number.isInteger(y)) return false;
  let hit = false;
  try {
    const p = diskTilePath(layer, z, x, y);
    if (fs.existsSync(p)) { fs.unlinkSync(p); hit = true; }
  } catch { /* 忽略 */ }
  if (tileMemCache.delete(key)) hit = true;
  return hit;
}

/** 清空磁盘瓦片缓存（无视 TTL，含空目录自底向上回收 + 内存同步清空）；返回删除文件数 */
export function clearTileDiskCache(): number {
  const root = tileCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    for (const layer of fs.readdirSync(root)) {
      const layerDir = path.join(root, layer);
      if (!fs.statSync(layerDir).isDirectory()) continue;
      for (const z of fs.readdirSync(layerDir)) {
        const zDir = path.join(layerDir, z);
        if (!fs.statSync(zDir).isDirectory()) continue;
        for (const x of fs.readdirSync(zDir)) {
          const xDir = path.join(zDir, x);
          if (!fs.statSync(xDir).isDirectory()) continue;
          for (const name of fs.readdirSync(xDir)) {
            if (!name.endsWith('.png')) continue;
            try { fs.unlinkSync(path.join(xDir, name)); removed++; } catch { /* 忽略 */ }
          }
          // 空目录自底向上回收，防目录层级堆积
          try { if (fs.readdirSync(xDir).length === 0) fs.rmdirSync(xDir); } catch { /* 忽略 */ }
        }
        try { if (fs.readdirSync(zDir).length === 0) fs.rmdirSync(zDir); } catch { /* 忽略 */ }
      }
      try { if (fs.readdirSync(layerDir).length === 0) fs.rmdirSync(layerDir); } catch { /* 忽略 */ }
    }
  } catch { /* 目录不可读 */ }
  tileMemCache.clear();
  geocodeCache.clear();
  return removed;
}
```

- [ ] **Step 2: tsc 校验**

Run: `npx tsc --noEmit`
Expected: EXIT=0（若报告既有无关错误，确认非本 Task 新增后继续）

- [ ] **Step 3: 提交**

```bash
git add server/routes/tile_proxy.ts
git commit -m "feat(cache): tile 缓存增补统计/清空导出供管理面板"
```

---

### Task 4: dem_proxy.ts 增补统计/枚举/删除导出

**Files:**
- Modify: `server/routes/dem_proxy.ts`（在 `cleanupOldDemCache()` 结束（L267）与「测试注入」注释段（L269）之间插入）

DEM 区有内存态 imageCache（L52，IMAGE_CACHE_MAX=8）/ failCoolDown（L54，FAIL_COOLDOWN_MS=30min）与磁盘缓存（`{dem_cache_dir}/{sha1}.json`，30 天 TTL）。注意 `clearDemCacheForTest()`（L280）会重置 `demCacheDirOverride`，**管理面板清空内存必须新增 `clearDemMemState()` 保留 override**，防止破坏测试/环境注入。

- [ ] **Step 1: 实现导出函数（由 Task 9 全链路测试覆盖；Step 2 用 tsc 校验语法）**

在 `cleanupOldDemCache` 函数结束的 `return removed;\n}` 之后、`// ════…\n// 测试注入\n// ════…` 注释之前插入：

```ts
// ═══════════════════════════════════════
// 缓存管理面板（统计 / 条目枚举 / 单条删除 / 内存与磁盘清空）
// ═══════════════════════════════════════

/** DEM 缓存条目元数据（缓存管理面板枚举用） */
export interface DemCacheEntryMeta {
  key: string;
  bytes: number;
  mtimeMs: number;
  ageMs: number;
}

/** 缓存统计（磁盘文件 + 内存 imageCache/failCoolDown） */
export function demCacheStats(): {
  files: number;
  bytes: number;
  imageEntries: number;
  failCooldownEntries: number;
  imageMax: number;
  ttlMs: number;
} {
  const out = {
    files: 0,
    bytes: 0,
    imageEntries: imageCache.size,
    failCooldownEntries: failCoolDown.size,
    imageMax: IMAGE_CACHE_MAX,
    ttlMs: DEM_CACHE_TTL_MS,
  };
  try {
    const root = demCacheDir();
    if (fs.existsSync(root)) {
      for (const name of fs.readdirSync(root)) {
        if (!name.endsWith('.json')) continue;
        try {
          const st = fs.statSync(path.join(root, name));
          out.files++;
          out.bytes += st.size;
        } catch { /* 并发删除等竞态：跳过 */ }
      }
    }
  } catch { /* 目录不存在或不可读 */ }
  return out;
}

/** 枚举磁盘缓存条目（mtime 新→旧，limit 截断；供缓存管理面板） */
export function listDemCacheEntries(limit = 1000): DemCacheEntryMeta[] {
  const root = demCacheDir();
  const out: DemCacheEntryMeta[] = [];
  try {
    if (!fs.existsSync(root)) return out;
    for (const name of fs.readdirSync(root)) {
      if (!name.endsWith('.json')) continue;
      try {
        const p = path.join(root, name);
        const st = fs.statSync(p);
        out.push({
          key: name.replace(/\.json$/, ''),
          bytes: st.size,
          mtimeMs: st.mtimeMs,
          ageMs: Date.now() - st.mtimeMs,
        });
      } catch { /* 并发删除等竞态：跳过 */ }
    }
  } catch { /* 目录不存在或不可读 */ }
  out.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return out.slice(0, limit);
}

/** 删除单条缓存（磁盘 + 内存同步清除）；返回是否命中任一 */
export function deleteDemCacheEntry(key: string): boolean {
  let hit = false;
  try {
    const p = path.join(demCacheDir(), `${key}.json`);
    if (fs.existsSync(p)) { fs.unlinkSync(p); hit = true; }
  } catch { /* 忽略 */ }
  // imageCache 的 key 是 COG 瓦片路径（非 sha1），此处防御性清除同名校验失败残留
  if (imageCache.delete(key)) hit = true;
  failCoolDown.delete(key);
  return hit;
}

/** 清空内存态（imageCache / failCoolDown；保留缓存目录 override，供管理面板而非测试隔离） */
export function clearDemMemState(): void {
  imageCache.clear();
  failCoolDown.clear();
}

/** 清空磁盘缓存（无视 TTL）；返回删除文件数 */
export function clearDemDiskCache(): number {
  const root = demCacheDir();
  if (!fs.existsSync(root)) return 0;
  let removed = 0;
  try {
    for (const name of fs.readdirSync(root)) {
      if (!name.endsWith('.json')) continue;
      try { fs.unlinkSync(path.join(root, name)); removed++; } catch { /* 忽略 */ }
    }
  } catch { /* 目录不可读 */ }
  imageCache.clear();
  failCoolDown.clear();
  return removed;
}
```

- [ ] **Step 2: tsc 校验**

Run: `npx tsc --noEmit`
Expected: EXIT=0（若报告既有无关错误，确认非本 Task 新增后继续）

- [ ] **Step 3: 提交**

```bash
git add server/routes/dem_proxy.ts
git commit -m "feat(cache): dem 缓存增补统计/枚举/删除导出供管理面板"
```

---

### Task 5: 新建 server/cache_admin.ts 聚合层

**Files:**
- Create: `server/cache_admin.ts`

把磁盘缓存 / 内存 TTL 缓存 / 数据文件 / 计数器统一为「分区」注册表，提供概览、条目枚举、详情、删除、清空、清扫的纯逻辑 API。内置注册磁盘 3 区（geo/tile/dem）+ 数据文件 7 项 + 计数器 1 项；内存区由 Task 7 在 server.ts 启动时注册。数据文件区只读（delete/clear 返回 403）。**类型约束：`getEntryDetail` 的 data 分支直接返回 `DataReadResult`（无 kind 字段，前端凭 `content !== undefined` 区分），disk/mem 分支带 kind。**

- [ ] **Step 1: 创建聚合层文件（本 Task 无独立测试，由 Task 9 全链路覆盖；Step 2 用 tsc 校验语法）**

新建 `server/cache_admin.ts`，完整内容如下：

```ts
// ═══════════════════════════════════════════════════════════════
// 缓存管理聚合层：把服务端磁盘缓存 / 内存 TTL 缓存 / 数据文件 / 计数器
// 统一为「分区」注册表，供 adminRouter 的 /api/admin/cache/* 端点与前端
// 「缓存与存储」Tab 消费。数据文件区只读（delete/clear 返回 403）。
// 内存缓存区由 server.ts 启动时 registerMemoryCache；磁盘/数据/计数器
// 在模块加载时内置注册（registerBuiltins，模块末尾执行）。
// ═══════════════════════════════════════════════════════════════
import fs from 'node:fs';
import path from 'node:path';
import {
  geoCacheStats, geoMemCacheStats, listGeoCacheCells, deleteGeoCacheCell,
  clearGeoMemCache, clearGeoDiskCache, sweepGeoDiskCache,
} from './geo_cache_store.ts';
import {
  tileMemCacheStats, tileDiskStats, listTileDiskEntries, deleteTileDiskEntry,
  clearTileDiskCache, clearTileMemCaches, sweepTileDiskCache,
} from './routes/tile_proxy.ts';
import {
  demCacheStats, listDemCacheEntries, deleteDemCacheEntry,
  clearDemMemState, clearDemDiskCache, cleanupOldDemCache,
} from './routes/dem_proxy.ts';
import { storeFilePath, activityLogDir, profilesFilePath } from './data_store.ts';
import { configFilePath } from './config_store.ts';
import { knowledgeBaseFilePath } from './knowledge_base.ts';
import { caseFilePath } from './case_store.ts';
import { chatLogDir } from './chat_log_store.ts';
import { verifyCodeCount } from './verify_codes.ts';

/** 条目元数据（disk/mem/data 枚举统一形态；bytes/mtimeMs/ageMs 仅 disk/data 有） */
export interface CacheEntryMeta {
  key: string;
  bytes?: number;
  mtimeMs?: number;
  ageMs?: number;
}

/** 内存 TTL 缓存注册项 */
export interface MemCacheReg {
  id: string;
  label: string;
  max: number;
  ttlMs: number;
  size: () => number;
  keys: () => string[];
  get: (key: string) => unknown;
  delete: (key: string) => boolean;
  clear: () => void;
}

/** 磁盘缓存注册项（clearMem 可选：清磁盘后同步清内存；sweep 可选：过期清扫） */
export interface DiskCacheReg {
  id: string;
  label: string;
  ttlMs?: number;
  stats: () => { files: number; bytes: number; extras?: Record<string, string | number> };
  list: (limit?: number) => CacheEntryMeta[];
  deleteEntry: (key: string) => boolean;
  clearAll: () => number;
  clearMem?: () => void;
  sweep?: () => number;
}

/** 数据文件读取结果（只读） */
export type DataReadResult =
  | { ok: true; bytes?: number; content: string; totalLines?: number; truncated?: boolean }
  | { ok: false; code?: number; error: string };

/** 数据文件注册项（只读：list 枚举 + read 读取内容） */
export interface DataFileReg {
  id: string;
  label: string;
  list: () => CacheEntryMeta[];
  read: (name: string) => DataReadResult;
}

/** 进程内计数器注册项（仅计数） */
export interface CounterReg {
  id: string;
  label: string;
  count: () => number;
}

const memRegs: MemCacheReg[] = [];
const diskRegs: DiskCacheReg[] = [];
const dataRegs: DataFileReg[] = [];
const counterRegs: CounterReg[] = [];

export function registerMemoryCache(reg: MemCacheReg): void { memRegs.push(reg); }
export function registerDiskCache(reg: DiskCacheReg): void { diskRegs.push(reg); }
export function registerDataFile(reg: DataFileReg): void { dataRegs.push(reg); }
export function registerCounter(reg: CounterReg): void { counterRegs.push(reg); }

/** 内置注册：磁盘缓存 3 区 + 数据文件 7 项 + 计数器 1 项（内存区由 server.ts 注册） */
function registerBuiltins(): void {
  registerDiskCache({
    id: 'geo',
    label: '地理网格缓存 geo_cache',
    ttlMs: 24 * 60 * 60 * 1000,
    stats: () => {
      const s = geoCacheStats();
      const m = geoMemCacheStats();
      return {
        files: s.cells,
        bytes: s.diskBytes,
        extras: {
          requests: s.requests, hits: s.hits, outbound: s.outbound,
          elements: s.elements, partialCells: s.partialCells,
          memEntries: m.entries, memMax: m.max,
          hitRate: s.requests > 0 ? `${((s.hits / s.requests) * 100).toFixed(1)}%` : '-',
        },
      };
    },
    list: (limit) => listGeoCacheCells(limit).map(c => ({
      key: `${c.fingerprint}:${c.cellKey}`, bytes: c.bytes, mtimeMs: c.mtimeMs, ageMs: Date.now() - c.mtimeMs,
    })),
    deleteEntry: (key) => {
      const idx = key.indexOf(':');
      if (idx <= 0) return false;
      return deleteGeoCacheCell(key.slice(0, idx), key.slice(idx + 1));
    },
    clearAll: () => clearGeoDiskCache(),
    clearMem: () => clearGeoMemCache(),
    sweep: () => sweepGeoDiskCache(),
  });

  registerDiskCache({
    id: 'tile',
    label: '地图瓦片缓存 tile_cache',
    ttlMs: 24 * 60 * 60 * 1000,
    stats: () => {
      const s = tileDiskStats();
      const m = tileMemCacheStats();
      return { files: s.files, bytes: s.bytes, extras: { tileMemEntries: m.tileEntries, geocodeMemEntries: m.geocodeEntries, memMax: m.max } };
    },
    list: (limit) => listTileDiskEntries(limit),
    deleteEntry: (key) => deleteTileDiskEntry(key),
    clearAll: () => clearTileDiskCache(),
    clearMem: () => clearTileMemCaches(),
    sweep: () => sweepTileDiskCache(),
  });

  registerDiskCache({
    id: 'dem',
    label: '高程缓存 dem_cache',
    ttlMs: 30 * 24 * 60 * 60 * 1000,
    stats: () => {
      const s = demCacheStats();
      return { files: s.files, bytes: s.bytes, extras: { imageMemEntries: s.imageEntries, failCooldownEntries: s.failCooldownEntries, imageMax: s.imageMax } };
    },
    list: (limit) => listDemCacheEntries(limit),
    deleteEntry: (key) => deleteDemCacheEntry(key),
    clearAll: () => clearDemDiskCache(),
    clearMem: () => clearDemMemState(),
    sweep: () => cleanupOldDemCache(),
  });

  // ── 数据文件区（只读） ──
  /** 单 JSON 文件数据项（config/license/knowledge/case/profiles） */
  const singleFile = (filePath: () => string, label: string): DataFileReg => ({
    id: `data-${label}`,
    label: path.basename(filePath()),
    list: () => {
      try {
        const p = filePath();
        if (!fs.existsSync(p)) return [];
        const st = fs.statSync(p);
        return [{ key: path.basename(p), bytes: st.size, mtimeMs: st.mtimeMs, ageMs: Date.now() - st.mtimeMs }];
      } catch { return []; }
    },
    read: () => {
      try {
        const p = filePath();
        if (!fs.existsSync(p)) return { ok: false, error: '文件不存在' };
        const st = fs.statSync(p);
        const raw = fs.readFileSync(p, 'utf8');
        return { ok: true, bytes: st.size, content: raw.slice(0, 200000), truncated: raw.length > 200000 };
      } catch (e) { return { ok: false, error: e instanceof Error ? e.message : '读取失败' }; }
    },
  });
  registerDataFile(singleFile(storeFilePath, 'license'));
  registerDataFile(singleFile(configFilePath, 'config'));
  registerDataFile(singleFile(knowledgeBaseFilePath, 'knowledge'));
  registerDataFile(singleFile(caseFilePath, 'case'));
  registerDataFile(singleFile(profilesFilePath, 'profiles'));

  /** 按日 JSONL 目录（chat-log / activity；read 取尾部 60 行，防大文件整读） */
  const jsonlDir = (dirPath: () => string, label: string): DataFileReg => ({
    id: `data-${label}`,
    label,
    list: () => {
      const out: CacheEntryMeta[] = [];
      try {
        if (!fs.existsSync(dirPath())) return out;
        for (const name of fs.readdirSync(dirPath())) {
          if (!name.endsWith('.jsonl')) continue;
          try {
            const st = fs.statSync(path.join(dirPath(), name));
            out.push({ key: name, bytes: st.size, mtimeMs: st.mtimeMs, ageMs: Date.now() - st.mtimeMs });
          } catch { /* 并发删除跳过 */ }
        }
      } catch { /* 目录不可读 */ }
      out.sort((a, b) => (b.mtimeMs ?? 0) - (a.mtimeMs ?? 0));
      return out;
    },
    read: (name) => {
      try {
        const p = path.join(dirPath(), name);
        if (!fs.existsSync(p)) return { ok: false, error: '文件不存在' };
        const st = fs.statSync(p);
        const lines = fs.readFileSync(p, 'utf8').split(/\r?\n/).filter(Boolean);
        const tail = lines.slice(-60);
        return { ok: true, bytes: st.size, content: tail.join('\n'), totalLines: lines.length, truncated: lines.length > 60 };
      } catch (e) { return { ok: false, error: e instanceof Error ? e.message : '读取失败' }; }
    },
  });
  registerDataFile(jsonlDir(chatLogDir, 'chat-log'));
  registerDataFile(jsonlDir(activityLogDir, 'activity'));

  // ── 计数器区 ──
  registerCounter({ id: 'verify-code', label: '兑换码校验计数器', count: () => verifyCodeCount() });
}

/** 概览：四区各自汇总（无副作用） */
export function getStorageOverview() {
  return {
    mem: memRegs.map(r => ({ id: r.id, label: r.label, max: r.max, ttlMs: r.ttlMs, entries: r.size() })),
    disk: diskRegs.map(r => ({ id: r.id, label: r.label, ttlMs: r.ttlMs ?? null, ...r.stats() })),
    data: dataRegs.map(r => {
      const items = r.list();
      return { id: r.id, label: r.label, files: items.length, bytes: items.reduce((s, f) => s + (f.bytes ?? 0), 0) };
    }),
    counter: counterRegs.map(r => ({ id: r.id, label: r.label, count: r.count() })),
  };
}

/** 条目枚举：disk/mem/data 支持；counter 无条目返回 []；limit 默认 100 上限 1000 */
export function listEntries(section: string, limit = 100): CacheEntryMeta[] {
  const n = Math.min(Math.max(1, limit), 1000);
  const d = diskRegs.find(r => r.id === section);
  if (d) return d.list(n);
  const m = memRegs.find(r => r.id === section);
  if (m) return m.keys().map(key => ({ key })).slice(0, n);
  const df = dataRegs.find(r => r.id === section);
  if (df) return df.list().slice(0, n);
  return [];
}

/** 单条目详情：disk → 元数据；mem → 值摘要；data → 文件内容（只读） */
export function getEntryDetail(section: string, key: string):
  | { ok: true; kind: 'disk'; meta: CacheEntryMeta }
  | { ok: true; kind: 'mem'; meta: CacheEntryMeta; content: string }
  | DataReadResult
  | { ok: false; code?: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) {
    const meta = d.list(10000).find(e => e.key === key);
    return meta ? { ok: true, kind: 'disk', meta } : { ok: false, error: '条目不存在' };
  }
  const m = memRegs.find(r => r.id === section);
  if (m) {
    if (!m.keys().includes(key)) return { ok: false, error: '条目不存在' };
    return { ok: true, kind: 'mem', meta: { key }, content: summarizeValue(m.get(key)) };
  }
  const df = dataRegs.find(r => r.id === section);
  if (df) return df.read(key);
  return { ok: false, code: 404, error: '未知分区' };
}

/** 值摘要：JSON 序列化，超 2000 字符截断 */
function summarizeValue(v: unknown): string {
  let raw: string;
  try { raw = typeof v === 'string' ? v : JSON.stringify(v); }
  catch { raw = String(v); }
  if (raw.length > 2000) return `${raw.slice(0, 2000)}\n…（已截断，共 ${raw.length} 字符）`;
  return raw;
}

/** 删除单条目：disk/mem 可删；data/counter 只读返回 403 */
export function deleteEntry(section: string, key: string):
  | { ok: true; data: { hit: boolean } }
  | { ok: false; code: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) return { ok: true, data: { hit: d.deleteEntry(key) } };
  const m = memRegs.find(r => r.id === section);
  if (m) return { ok: true, data: { hit: m.delete(key) } };
  const df = dataRegs.find(r => r.id === section);
  if (df) return { ok: false, code: 403, error: '数据文件区只读，禁止删除' };
  if (counterRegs.some(r => r.id === section)) return { ok: false, code: 403, error: '计数器只读，禁止删除' };
  return { ok: false, code: 404, error: '未知分区' };
}

/** 清空分区：disk/mem 可清（disk 返回删除文件数）；data/counter 只读返回 403 */
export function clearSection(section: string):
  | { ok: true; data: { removed: number } }
  | { ok: false; code: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) {
    const removed = d.clearAll();
    d.clearMem?.();
    return { ok: true, data: { removed } };
  }
  const m = memRegs.find(r => r.id === section);
  if (m) { m.clear(); return { ok: true, data: { removed: 0 } }; }
  const df = dataRegs.find(r => r.id === section);
  if (df) return { ok: false, code: 403, error: '数据文件区只读，禁止清空' };
  if (counterRegs.some(r => r.id === section)) return { ok: false, code: 403, error: '计数器只读，禁止清空' };
  return { ok: false, code: 404, error: '未知分区' };
}

/** 清理过期：仅注册了 sweep 的磁盘分区支持；其余 400 */
export function sweepSection(section: string):
  | { ok: true; data: { removed: number } }
  | { ok: false; code: number; error: string } {
  const d = diskRegs.find(r => r.id === section);
  if (d) {
    if (!d.sweep) return { ok: false, code: 400, error: '该分区无定期清扫逻辑' };
    return { ok: true, data: { removed: d.sweep() } };
  }
  return { ok: false, code: 400, error: '仅磁盘缓存分区支持清扫' };
}

/** 测试隔离：清空注册表并重新内置注册（缓存测试 beforeEach 调用；内存区由测试自行注册） */
export function resetCacheAdminForTest(): void {
  memRegs.length = 0;
  diskRegs.length = 0;
  dataRegs.length = 0;
  counterRegs.length = 0;
  registerBuiltins();
}

// 模块加载即内置注册（磁盘 3 区 / 数据 7 项 / 计数器 1 项）
registerBuiltins();
```

- [ ] **Step 2: tsc 校验**

Run: `npx tsc --noEmit`
Expected: EXIT=0（若报告 geo/tile/dem 模块缺 Task 2/3/4 的导出，先完成 Task 2-4 再回此校验；若报告既有无关错误，确认非本 Task 新增后继续）

- [ ] **Step 3: 提交**

```bash
git add server/cache_admin.ts
git commit -m "feat(cache): 新增缓存管理聚合层（分区注册表 + 概览/枚举/详情/删除/清空/清扫）"
```

---

### Task 6: admin.ts 新增 6 个缓存管理端点

**Files:**
- Modify: `server/routes/admin.ts`（三处：import 区 L31 后 / API_CATALOG L441 后 / 端点区 L814-816 之间）

端点全部走 ADMIN_TOKEN 守卫；写操作（delete/clear/sweep）统一 `appendAudit + saveStore` 落审计（被拒的写也记 `*-denied`，便于排查越权尝试）。数据文件区只读由聚合层返回 403。

- [ ] **Step 1: 追加聚合层 import**

在 `server/routes/admin.ts` 第 31 行 `import { geoCacheStats } from '../geo_cache_store.ts';` 之后插入：

```ts
import {
  getStorageOverview, listEntries, getEntryDetail,
  deleteEntry, clearSection, sweepSection,
} from '../cache_admin.ts';
```

- [ ] **Step 2: API_CATALOG 追加 6 行**

在 `server/routes/admin.ts` 第 441 行（`'/api/admin/geo-cache-stats'` 行）之后插入：

```ts
  { method: 'GET', path: '/api/admin/cache/overview', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '缓存与存储概览（磁盘/内存/数据文件/计数器四区）' },
  { method: 'GET', path: '/api/admin/cache/entries', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '缓存条目枚举（?section= 分区 & limit= 默认 100 上限 1000）' },
  { method: 'GET', path: '/api/admin/cache/entry', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '缓存条目详情（?section= & key=；内存返回摘要、数据文件返回内容只读）' },
  { method: 'POST', path: '/api/admin/cache/delete', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '删除缓存条目（数据文件区/计数器只读返回 403）' },
  { method: 'POST', path: '/api/admin/cache/clear', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '清空缓存分区（数据文件区/计数器只读返回 403）' },
  { method: 'POST', path: '/api/admin/cache/sweep', guard: 'ADMIN_TOKEN', rateLimit: '-', description: '清理缓存分区过期条目（仅磁盘区）' },
```

- [ ] **Step 3: 插入 6 个端点**

在 `server/routes/admin.ts` 的 `geo-cache-stats` 端点（L812-814）结束的 `});` 之后、`// R15 安全日志视图` 注释（L816）之前插入：

```ts
// ─── 缓存与存储管理（聚合层 cache_admin.ts；写操作走审计落盘） ───

// 概览：磁盘缓存 / 内存缓存 / 数据文件 / 计数器四区汇总（无副作用）
adminRouter.get('/api/admin/cache/overview', (_req, res) => {
  res.json(getStorageOverview());
});

// 条目枚举（?section= 分区 id & limit=；counter 区无条目返回空数组）
adminRouter.get('/api/admin/cache/entries', (req, res) => {
  const section = typeof req.query.section === 'string' ? req.query.section : '';
  const limit = Math.min(Math.max(1, Number(req.query.limit) || 100), 1000);
  res.json({ section, entries: listEntries(section, limit) });
});

// 单条目详情（?section= & key=；mem 返回内容摘要、data 返回文件内容只读）
adminRouter.get('/api/admin/cache/entry', (req, res) => {
  const section = typeof req.query.section === 'string' ? req.query.section : '';
  const key = typeof req.query.key === 'string' ? req.query.key : '';
  const result = getEntryDetail(section, key);
  res.status(result.ok ? 200 : (result.code ?? 404)).json(result.ok ? result : { error: result.error });
});

// 删除单条目（data/counter 只读返回 403；被拒亦落审计 cache-delete-denied）
adminRouter.post('/api/admin/cache/delete', (req, res) => {
  const store = loadStore();
  const section = typeof req.body?.section === 'string' ? req.body.section : '';
  const key = typeof req.body?.key === 'string' ? req.body.key : '';
  const result = deleteEntry(section, key);
  appendAudit(store, { action: result.ok ? 'cache-delete' : 'cache-delete-denied', target: `${section}:${key}`, detail: result.ok ? '删除缓存条目' : result.error });
  saveStore(store);
  res.status(result.ok ? 200 : result.code).json(result.ok ? result.data : { error: result.error });
});

// 清空分区（data/counter 只读返回 403；disk 返回删除文件数）
adminRouter.post('/api/admin/cache/clear', (req, res) => {
  const store = loadStore();
  const section = typeof req.body?.section === 'string' ? req.body.section : '';
  const result = clearSection(section);
  appendAudit(store, { action: result.ok ? 'cache-clear' : 'cache-clear-denied', target: section, detail: result.ok ? `清空分区，移除 ${result.data.removed} 项` : result.error });
  saveStore(store);
  res.status(result.ok ? 200 : result.code).json(result.ok ? result.data : { error: result.error });
});

// 清理过期（仅注册了 sweep 的磁盘分区支持；其余 400）
adminRouter.post('/api/admin/cache/sweep', (req, res) => {
  const store = loadStore();
  const section = typeof req.body?.section === 'string' ? req.body.section : '';
  const result = sweepSection(section);
  appendAudit(store, { action: result.ok ? 'cache-sweep' : 'cache-sweep-denied', target: section, detail: result.ok ? `清扫过期，移除 ${result.data.removed} 项` : result.error });
  saveStore(store);
  res.status(result.ok ? 200 : result.code).json(result.ok ? result.data : { error: result.error });
});
```

- [ ] **Step 4: tsc 校验**

Run: `npx tsc --noEmit`
Expected: EXIT=0（若报告 cache_admin 缺 Task 5 导出，先完成 Task 5；其余既有错误确认非本 Task 新增后继续）

- [ ] **Step 5: 提交**

```bash
git add server/routes/admin.ts
git commit -m "feat(cache): admin 新增缓存概览/枚举/详情/删除/清空/清扫 6 端点（写操作审计）"
```

---

### Task 7: server.ts 注册 3 条内存缓存进聚合层

**Files:**
- Modify: `server.ts`（import 区 `createTtlCache` 行之后 + `async function startServer()` L1435 之前）

把 server.ts 的三个内存 TTL 缓存实例（`auditSnapshotCache` L670 / `engineResultCache` L949 / `baseChartCache` L986）注册进聚合层注册表，缓存面板内存区即可枚举/查看/删除/清空。

- [ ] **Step 1: 补 import**

`server.ts` 现有 `import { createTtlCache } from './server/engine_cache.ts';`（L48）之后追加一行：

```ts
import { registerMemoryCache } from './server/cache_admin.ts';
```

- [ ] **Step 2: 注册三个缓存实例**

在 `async function startServer()`（L1435）之前插入以下注册块（透传既有实例，不改变任何缓存行为；max/ttlMs 与 createTtlCache 实参一致）：

```ts
// ─── 缓存管理面板：注册内存 TTL 缓存实例（只读透传，不改变缓存行为） ───
registerMemoryCache({
  id: 'mem-engine-result',
  label: '引擎推算结果缓存',
  max: 50,
  ttlMs: 10 * 60 * 1000,
  size: () => engineResultCache.size(),
  keys: () => engineResultCache.keys(),
  get: (key) => engineResultCache.get(key),
  delete: (key) => engineResultCache.delete(key),
  clear: () => engineResultCache.clear(),
});
registerMemoryCache({
  id: 'mem-base-chart',
  label: '基础命盘缓存',
  max: 50,
  ttlMs: 10 * 60 * 1000,
  size: () => baseChartCache.size(),
  keys: () => baseChartCache.keys(),
  get: (key) => baseChartCache.get(key),
  delete: (key) => baseChartCache.delete(key),
  clear: () => baseChartCache.clear(),
});
registerMemoryCache({
  id: 'mem-audit-snapshot',
  label: '审计快照缓存',
  max: 50,
  ttlMs: 10 * 60 * 1000,
  size: () => auditSnapshotCache.size(),
  keys: () => auditSnapshotCache.keys(),
  get: (key) => auditSnapshotCache.get(key),
  delete: (key) => auditSnapshotCache.delete(key),
  clear: () => auditSnapshotCache.clear(),
});
```

注意：三个实例均为模块顶层常量（L670/L949/L986），注册块插在其声明之后、startServer 之前即可直接引用；registerMemoryCache 为模块加载即注册（与 cache_admin.ts 内置注册同语义）。

- [ ] **Step 3: tsc 校验**

Run: `npx tsc --noEmit`
Expected: EXIT=0

- [ ] **Step 4: 提交**

```bash
git add server.ts
git commit -m "feat(cache): server.ts 注册 3 条内存 TTL 缓存进缓存管理聚合层"
```

---

### Task 8: 前端新增「缓存与存储」Tab（CachesTab + AdminPanel 集成）

**Files:**
- Create: `src/components/admin/CachesTab.tsx`
- Modify: `src/components/admin/AdminPanel.tsx`（5 处：lucide import / lazy 声明 / TabId 联合 / TABS 数组 / 渲染分支）

AdminPanel 增加第 9 个 Tab「缓存与存储」，四区块渲染缓存概览：磁盘缓存（geo/tile/dem 三区，可枚举/删除/清空/清扫）、内存 TTL 缓存（server.ts 注册 3 条，可枚举/详情/删除/清空）、数据文件（7 项只读，可查看内容）、计数器（1 项只读）。端点契约对齐 Task 6 的 `/api/admin/cache/*`。

- [ ] **Step 1: 创建 CachesTab.tsx**

新建 `src/components/admin/CachesTab.tsx`，完整内容如下（类型与 Task 5 聚合层 / Task 6 端点返回结构逐字段对齐）：

```tsx
/*
 * R10 后台管理 — 缓存与存储 Tab
 *
 * 四区块：磁盘缓存（geo/tile/dem，可枚举/删除/清空/清扫）/ 内存 TTL 缓存
 * （server.ts 注册 3 条，可枚举/详情/删除/清空）/ 数据文件（只读 7 项，可查看内容）/
 * 计数器（只读 1 项）。端点契约对齐 server/routes/admin.ts /api/admin/cache/*。
 */

import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw, Trash2, Eye, FileText, X, Boxes } from 'lucide-react';
import { adminFetch, useAdminToken, box, boxStyle, btnCls, dangerBtnCls } from './shared';

// ─── 类型（对齐 /api/admin/cache/* 返回结构） ───

interface CacheMemSection { id: string; label: string; max: number; ttlMs: number; entries: number; }
interface CacheDiskSection { id: string; label: string; ttlMs: number | null; files: number; bytes: number; extras?: Record<string, string | number>; }
interface CacheDataSection { id: string; label: string; files: number; bytes: number; }
interface CacheCounterSection { id: string; label: string; count: number; }
interface CacheOverview {
  mem: CacheMemSection[];
  disk: CacheDiskSection[];
  data: CacheDataSection[];
  counter: CacheCounterSection[];
}
interface CacheEntry { key: string; bytes?: number; mtimeMs?: number; ageMs?: number; }
/** 详情统一形态：disk 仅元数据；mem 含内容摘要；data 为文件内容（无 kind）；失败 ok=false */
interface EntryDetail {
  ok: boolean;
  kind?: 'disk' | 'mem';
  meta?: CacheEntry;
  content?: string;
  bytes?: number;
  totalLines?: number;
  truncated?: boolean;
  error?: string;
}

// ─── 格式化工具（zh-CN 24h 制） ───

function fmtBytes(n?: number): string {
  if (n === undefined || Number.isNaN(n)) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function fmtTtl(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 60_000) return `${Math.round(ms / 1000)} 秒`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} 分钟`;
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)} 小时`;
  return `${Math.round(ms / 86_400_000)} 天`;
}

function fmtAge(ms?: number): string {
  if (ms === undefined) return '—';
  if (ms < 60_000) return `${Math.max(0, Math.round(ms / 1000))} 秒前`;
  if (ms < 3_600_000) return `${Math.round(ms / 60_000)} 分钟前`;
  if (ms < 86_400_000) return `${Math.round(ms / 3_600_000)} 小时前`;
  return `${Math.round(ms / 86_400_000)} 天前`;
}

function fmtDate(ms?: number): string {
  if (ms === undefined) return '—';
  return new Date(ms).toLocaleString('zh-CN', { hour12: false });
}

// ─── 通用卡片 ───

function SectionCard({ title, sub, actions, children }: {
  title: string;
  sub?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={box} style={boxStyle}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <div className="text-xs font-bold text-amber-300">{title}</div>
          {sub && <div className="text-[10px] text-slate-500 mt-0.5">{sub}</div>}
        </div>
        {actions && <div className="flex items-center gap-1.5">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

// ─── 磁盘缓存区（geo/tile/dem） ───

function DiskSection({ s, entries, onLoad, onView, onDelete, onClear, onSweep }: {
  s: CacheDiskSection;
  entries?: CacheEntry[];
  onLoad: () => void;
  onView: (key: string) => void;
  onDelete: (key: string) => void;
  onClear: () => void;
  onSweep: () => void;
}) {
  return (
    <SectionCard
      title={s.label}
      sub={`${s.files} 个文件 · ${fmtBytes(s.bytes)} · TTL ${fmtTtl(s.ttlMs)}`}
      actions={
        <>
          <button className={btnCls} onClick={onLoad}>查看条目</button>
          <button className={btnCls} onClick={onSweep}>清扫过期</button>
          <button className={dangerBtnCls} onClick={onClear}>清空</button>
        </>
      }
    >
      {s.extras && (
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(s.extras).map(([k, v]) => (
            <span key={k} className="px-2 py-0.5 rounded-md bg-theme-inset/60 border border-theme/60 text-[10px] text-slate-400">
              {k}: <span className="text-slate-200">{String(v)}</span>
            </span>
          ))}
        </div>
      )}
      {entries && (
        <div className="max-h-52 overflow-y-auto rounded-lg border border-theme/60">
          <table className="w-full text-left text-[11px]">
            <thead className="sticky top-0 bg-[#1a1a3a] text-slate-400">
              <tr>
                <th className="px-2 py-1.5 font-medium">键</th>
                <th className="px-2 py-1.5 font-medium">大小</th>
                <th className="px-2 py-1.5 font-medium">龄</th>
                <th className="px-2 py-1.5 font-medium w-20">操作</th>
              </tr>
            </thead>
            <tbody className="text-slate-300">
              {entries.length === 0 ? (
                <tr><td className="px-2 py-2 text-slate-500" colSpan={4}>无条目</td></tr>
              ) : entries.map(e => (
                <tr key={e.key} className="border-t border-theme/40">
                  <td className="px-2 py-1.5 truncate max-w-[220px]" title={e.key}>{e.key}</td>
                  <td className="px-2 py-1.5">{fmtBytes(e.bytes)}</td>
                  <td className="px-2 py-1.5">{fmtAge(e.ageMs)}</td>
                  <td className="px-2 py-1.5">
                    <div className="flex gap-1">
                      <button className="cursor-pointer text-slate-400 hover:text-amber-300" title="详情" onClick={() => onView(e.key)}><Eye className="w-3.5 h-3.5" /></button>
                      <button className="cursor-pointer text-slate-400 hover:text-red-400" title="删除" onClick={() => onDelete(e.key)}><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </SectionCard>
  );
}

// ─── 内存 TTL 缓存区 ───

function MemSection({ m, entries, onLoad, onView, onDelete, onClear }: {
  m: CacheMemSection;
  entries?: CacheEntry[];
  onLoad: () => void;
  onView: (key: string) => void;
  onDelete: (key: string) => void;
  onClear: () => void;
}) {
  return (
    <SectionCard
      title={m.label}
      sub={`${m.entries}/${m.max} 条 · TTL ${fmtTtl(m.ttlMs)}`}
      actions={
        <>
          <button className={btnCls} onClick={onLoad}>查看键</button>
          <button className={dangerBtnCls} onClick={onClear}>清空</button>
        </>
      }
    >
      {entries && (
        entries.length === 0 ? (
          <div className="text-[11px] text-slate-500">无条目</div>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {entries.map(e => (
              <div key={e.key} className="flex items-center gap-1 px-2 py-1 rounded-md bg-theme-inset/60 border border-theme/60 text-[10px] text-slate-300">
                <span className="truncate max-w-[180px]" title={e.key}>{e.key}</span>
                <button className="cursor-pointer text-slate-400 hover:text-amber-300" title="详情" onClick={() => onView(e.key)}><Eye className="w-3 h-3" /></button>
                <button className="cursor-pointer text-slate-400 hover:text-red-400" title="删除" onClick={() => onDelete(e.key)}><Trash2 className="w-3 h-3" /></button>
              </div>
            ))}
          </div>
        )
      )}
    </SectionCard>
  );
}

// ─── 数据文件区（只读） ───

function DataSection({ d, entries, onLoad, onView }: {
  d: CacheDataSection;
  entries?: CacheEntry[];
  onLoad: () => void;
  onView: (key: string) => void;
}) {
  return (
    <SectionCard
      title={d.label}
      sub={`${d.files} 个文件 · ${fmtBytes(d.bytes)} · 只读`}
      actions={<button className={btnCls} onClick={onLoad}>列出文件</button>}
    >
      {entries && (
        entries.length === 0 ? (
          <div className="text-[11px] text-slate-500">无文件</div>
        ) : (
          <div className="space-y-1">
            {entries.map(e => (
              <div key={e.key} className="flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-theme-inset/60 border border-theme/60 text-[11px] text-slate-300">
                <span className="truncate" title={e.key}>{e.key}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[10px] text-slate-500">{fmtBytes(e.bytes)} · {fmtAge(e.ageMs)}</span>
                  <button className="cursor-pointer text-slate-400 hover:text-amber-300 inline-flex items-center gap-1" onClick={() => onView(e.key)}>
                    <FileText className="w-3 h-3" /> 查看内容
                  </button>
                </div>
              </div>
            ))}
          </div>
        )
      )}
    </SectionCard>
  );
}

// ─── 主组件 ───

const CachesTab: React.FC = () => {
  const token = useAdminToken();
  const [overview, setOverview] = useState<CacheOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [entries, setEntries] = useState<Record<string, CacheEntry[]>>({});
  const [detail, setDetail] = useState<EntryDetail | null>(null);

  const wrap = useCallback(async (fn: () => Promise<void>, okText?: string) => {
    setBusy(true); setMsg(null);
    try { await fn(); if (okText) setMsg({ ok: true, text: okText }); }
    catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '操作失败' }); }
    finally { setBusy(false); }
  }, []);

  /** 静默刷新概览 + 已展开分区条目（写操作后调用；不设 busy，避免嵌套 wrap 互相清 msg） */
  const refreshOverview = useCallback(async () => {
    const o = await adminFetch('/api/admin/cache/overview', token);
    setOverview(o);
    const next: Record<string, CacheEntry[]> = {};
    for (const s of o.disk as CacheDiskSection[]) {
      if (entries[s.id] !== undefined) {
        const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(s.id)}&limit=100`, token);
        next[s.id] = r.entries;
      }
    }
    for (const s of o.mem as CacheMemSection[]) {
      if (entries[s.id] !== undefined) {
        const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(s.id)}&limit=100`, token);
        next[s.id] = r.entries;
      }
    }
    for (const s of o.data as CacheDataSection[]) {
      if (entries[s.id] !== undefined) {
        const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(s.id)}&limit=100`, token);
        next[s.id] = r.entries;
      }
    }
    setEntries(prev => ({ ...prev, ...next }));
  }, [token, entries]);

  const loadOverview = useCallback(() => wrap(async () => {
    const o = await adminFetch('/api/admin/cache/overview', token);
    setOverview(o);
  }), [token, wrap]);

  useEffect(() => { void loadOverview(); }, [loadOverview]);

  const loadEntries = useCallback((section: string) => wrap(async () => {
    const r = await adminFetch(`/api/admin/cache/entries?section=${encodeURIComponent(section)}&limit=100`, token);
    setEntries(prev => ({ ...prev, [section]: r.entries }));
  }), [token, wrap]);

  const viewDetail = useCallback(async (section: string, key: string) => {
    try {
      const b = await adminFetch(`/api/admin/cache/entry?section=${encodeURIComponent(section)}&key=${encodeURIComponent(key)}`, token);
      setDetail(b);
    } catch (e) { setMsg({ ok: false, text: e instanceof Error ? e.message : '读取详情失败' }); }
  }, [token]);

  const delEntry = useCallback((section: string, key: string) => wrap(async () => {
    const b = await adminFetch('/api/admin/cache/delete', token, {
      method: 'POST',
      body: JSON.stringify({ section, key }),
    });
    if (b.hit) setEntries(prev => ({ ...prev, [section]: (prev[section] ?? []).filter(e => e.key !== key) }));
    await refreshOverview();
    setMsg({ ok: true, text: b.hit ? `已删除「${key}」` : `条目「${key}」不存在` });
  }), [token, wrap, refreshOverview]);

  const clearSection = useCallback((section: string, label: string) => wrap(async () => {
    const b = await adminFetch('/api/admin/cache/clear', token, {
      method: 'POST',
      body: JSON.stringify({ section }),
    });
    await refreshOverview();
    setMsg({ ok: true, text: `${label} 已清空，移除 ${b.removed} 项` });
  }), [token, wrap, refreshOverview]);

  const sweepSection = useCallback((section: string, label: string) => wrap(async () => {
    const b = await adminFetch('/api/admin/cache/sweep', token, {
      method: 'POST',
      body: JSON.stringify({ section }),
    });
    await refreshOverview();
    setMsg({ ok: true, text: `${label} 清扫完成，移除 ${b.removed} 项` });
  }), [token, wrap, refreshOverview]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-slate-300">
          <Boxes className="w-4 h-4" />
          <span className="text-xs font-bold">缓存与存储</span>
          {busy && <RefreshCw className="w-3.5 h-3.5 animate-spin text-slate-400" />}
        </div>
        <button className={btnCls} onClick={() => void loadOverview()} disabled={busy}>
          <RefreshCw className="w-3 h-3" /> 刷新
        </button>
      </div>

      {msg && (
        <div className={`text-xs ${msg.ok ? 'text-green-400' : 'text-red-400'}`}>{msg.text}</div>
      )}

      {!overview ? (
        <div className="text-xs text-slate-500">加载中…</div>
      ) : (
        <>
          {/* 磁盘缓存区 */}
          <div className="space-y-3">
            {overview.disk.map(s => (
              <DiskSection
                key={s.id}
                s={s}
                entries={entries[s.id]}
                onLoad={() => void loadEntries(s.id)}
                onView={(key) => void viewDetail(s.id, key)}
                onDelete={(key) => { if (window.confirm(`删除缓存条目「${key}」？`)) void delEntry(s.id, key); }}
                onClear={() => { if (window.confirm(`清空「${s.label}」全部 ${s.files} 个文件？`)) void clearSection(s.id, s.label); }}
                onSweep={() => { if (window.confirm(`清扫「${s.label}」过期条目？`)) void sweepSection(s.id, s.label); }}
              />
            ))}
          </div>

          {/* 内存缓存区 */}
          <div className="space-y-3">
            {overview.mem.map(m => (
              <MemSection
                key={m.id}
                m={m}
                entries={entries[m.id]}
                onLoad={() => void loadEntries(m.id)}
                onView={(key) => void viewDetail(m.id, key)}
                onDelete={(key) => { if (window.confirm(`删除内存缓存「${key}」？`)) void delEntry(m.id, key); }}
                onClear={() => { if (window.confirm(`清空「${m.label}」全部内存条目？`)) void clearSection(m.id, m.label); }}
              />
            ))}
          </div>

          {/* 数据文件区（只读） */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {overview.data.map(d => (
              <DataSection
                key={d.id}
                d={d}
                entries={entries[d.id]}
                onLoad={() => void loadEntries(d.id)}
                onView={(key) => void viewDetail(d.id, key)}
              />
            ))}
          </div>

          {/* 计数器区（只读） */}
          {overview.counter.length > 0 && (
            <div className={box} style={boxStyle}>
              <div className="text-xs font-bold text-amber-300">计数器</div>
              <div className="flex flex-wrap gap-2">
                {overview.counter.map(c => (
                  <div key={c.id} className="rounded-lg bg-theme-inset/60 border border-theme/60 px-3 py-1.5">
                    <span className="text-[10px] text-slate-500">{c.label}</span>
                    <span className="ml-2 text-sm font-bold text-amber-300">{c.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* 详情弹层 */}
      {detail && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={() => setDetail(null)}>
          <div className="w-full max-w-2xl rounded-xl" style={boxStyle} onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 py-2 border-b border-theme/60">
              <span className="text-xs font-bold text-amber-300 truncate">{detail.meta?.key ?? '详情'}</span>
              <button className="cursor-pointer text-slate-400 hover:text-slate-200" onClick={() => setDetail(null)}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 max-h-[70vh] overflow-y-auto">
              {detail.ok && detail.kind === 'disk' && detail.meta ? (
                <pre className="text-[11px] text-slate-300 whitespace-pre-wrap">{`键：${detail.meta.key}
大小：${fmtBytes(detail.meta.bytes)}
修改时间：${fmtDate(detail.meta.mtimeMs)}
龄：${fmtAge(detail.meta.ageMs)}

（磁盘缓存仅元数据，文件内容存于磁盘）`}</pre>
              ) : detail.ok && detail.kind === 'mem' && detail.meta ? (
                <pre className="text-[11px] text-slate-300 whitespace-pre-wrap">{`键：${detail.meta.key}

${detail.content ?? ''}`}</pre>
              ) : detail.ok ? (
                <>
                  <div className="text-[10px] text-slate-500 mb-1">
                    大小 {fmtBytes(detail.bytes)} · 共 {detail.totalLines ?? '—'} 行
                    {detail.truncated ? '（仅显示尾部，已截断）' : ''}
                  </div>
                  <pre className="text-[11px] text-slate-300 whitespace-pre-wrap">{detail.content}</pre>
                </>
              ) : (
                <div className="text-xs text-red-400">{detail.error ?? '读取失败'}</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CachesTab;
```

- [ ] **Step 2: AdminPanel.tsx 集成（5 处）**

`src/components/admin/AdminPanel.tsx` 按下列修改点逐一改（每处 old → new 唯一匹配）：

**① lucide import 追加 HardDrive（L10-12）**

```tsx
import {
  ShieldAlert, LayoutDashboard, Users, Ticket, Boxes, Braces, ScrollText, Settings2, Loader2, UserSearch, HardDrive,
} from 'lucide-react';
```

**② 懒加载声明（L22 ProfileTab 行后追加）**

```tsx
const CachesTab = React.lazy(() => import('./CachesTab'));
```

**③ TabId 联合加 'cache'（L24）**

```tsx
type TabId = 'overview' | 'users' | 'codes' | 'modules' | 'api' | 'logs' | 'settings' | 'profile' | 'cache';
```

**④ TABS 数组追加（L34 settings 行后）**

```tsx
  { id: 'settings', label: '系统配置', icon: <Settings2 className="w-3.5 h-3.5" /> },
  { id: 'cache', label: '缓存与存储', icon: <HardDrive className="w-3.5 h-3.5" /> },
];
```

**⑤ 渲染分支追加（L121 settings 分支后）**

```tsx
        {tab === 'settings' && <SettingsTab />}
        {tab === 'cache' && <CachesTab />}
```

- [ ] **Step 3: 类型检查 + 构建校验**

Run: `npx tsc --noEmit`
Expected: EXIT=0（若报 CachesTab 内类型错，按 IDE 提示修正；若报既有无关错误，确认非本 Task 新增后继续）

Run: `npx vite build`
Expected: 构建成功，产物含懒加载 chunk（`CachesTab-*.js`）

- [ ] **Step 4: 提交**

```bash
git add src/components/admin/CachesTab.tsx src/components/admin/AdminPanel.tsx
git commit -m "feat(cache): 后台新增「缓存与存储」Tab（磁盘/内存/数据文件/计数器四区）"
```

---

### Task 9: cache_admin.test.ts 聚合层与端点全链路测试

**Files:**
- Create: `tests/server/cache_admin.test.ts`
- Test: `tests/server/cache_admin.test.ts`

测试覆盖两层：聚合层（cache_admin.ts 注册表/概览/枚举/详情/删除/清空/清扫 + 只读保护）与 6 个 admin 端点（含审计落盘）。磁盘缓存区用 os.tmpdir() 假目录模拟（beforeEach 重建 4 个 json 文件，old.json 拨 70s 前 mtime 供清扫用例）；LICENSE_DATA_FILE 指向不存在的文件——loadStore 对不存在文件返回 EMPTY、appendAudit 自动初始化 auditLogs，写操作无需 writeSeed 即可验证审计落盘。

- [ ] **Step 1: 写测试文件**

创建 `tests/server/cache_admin.test.ts`，完整内容如下：

```ts
/**
 * cache_admin 聚合层与 /api/admin/cache/* 端点全链路测试
 *
 * 聚合层：注册表（内存/磁盘/数据文件/计数器）→ 概览/枚举/详情/删除/清空/清扫 + 只读保护。
 * 端点：withEnv 快照还原 + withServer 壳 + fetch 直测（模式沿用 tests/server/admin.test.ts）。
 * 磁盘缓存区：os.tmpdir() 假目录，beforeEach 重建 4 个 json 文件（old.json mtime 70s 前）。
 * 写操作审计：LICENSE_DATA_FILE 指向不存在的文件，loadStore 返回 EMPTY + appendAudit 自动初始化，无需 writeSeed。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { adminRouter } from '../../server/routes/admin';
import { createTtlCache } from '../../server/engine_cache';
import {
  resetCacheAdminForTest, registerMemoryCache, registerDiskCache,
  registerDataFile, registerCounter, getStorageOverview, listEntries,
  getEntryDetail, deleteEntry, clearSection, sweepSection,
} from '../../server/cache_admin';
import type { CacheEntryMeta } from '../../server/cache_admin';
import { saveConfig } from '../../server/config_store';

const SECRET = 'a'.repeat(40);

let tmpFile = '';
let tmpConfig = '';
let fakeDir = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `cache_admin_test_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  tmpConfig = path.join(os.tmpdir(), `cache_admin_cfg_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  fakeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cache-admin-fake-'));
  // 4 个假磁盘缓存文件；old.json mtime 拨到 70s 前，供清扫用例
  fs.writeFileSync(path.join(fakeDir, 'a.json'), '{"a":1}', 'utf8');
  fs.writeFileSync(path.join(fakeDir, 'b.json'), '{"b":2}', 'utf8');
  fs.writeFileSync(path.join(fakeDir, 'fake.json'), '{"fake":true}', 'utf8');
  fs.writeFileSync(path.join(fakeDir, 'old.json'), '{"old":1}', 'utf8');
  const oldMtime = new Date(Date.now() - 70 * 1000);
  fs.utimesSync(path.join(fakeDir, 'old.json'), oldMtime, oldMtime);
  resetCacheAdminForTest();
  registerFakes();
});

afterEach(() => {
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  if (fs.existsSync(tmpConfig)) fs.unlinkSync(tmpConfig);
  fs.rmSync(fakeDir, { recursive: true, force: true });
});

/** 注册 4 类假分区：mem-fake / disk-fake / data-fake / counter-fake */
function registerFakes(): void {
  const mem = createTtlCache<unknown>(10, 60_000);
  mem.set('k1', { engine: 'bazi', ok: true });
  mem.set('k2', 'raw-string');
  registerMemoryCache({
    id: 'mem-fake', label: '测试内存缓存', max: 10, ttlMs: 60_000,
    size: () => mem.size(), keys: () => mem.keys(),
    get: (k) => mem.get(k), delete: (k) => mem.delete(k), clear: () => mem.clear(),
  });
  registerDiskCache({
    id: 'disk-fake', label: '测试磁盘缓存', ttlMs: 24 * 3600 * 1000,
    stats: () => {
      const names = fs.readdirSync(fakeDir).filter(n => n.endsWith('.json'));
      const bytes = names.reduce((s, n) => s + fs.statSync(path.join(fakeDir, n)).size, 0);
      return { files: names.length, bytes };
    },
    list: (limit = 100) => {
      const now = Date.now();
      return fs.readdirSync(fakeDir)
        .filter(n => n.endsWith('.json'))
        .slice(0, limit)
        .map<CacheEntryMeta>(n => {
          const st = fs.statSync(path.join(fakeDir, n));
          return { key: n, bytes: st.size, mtimeMs: st.mtimeMs, ageMs: now - st.mtimeMs };
        });
    },
    deleteEntry: (key) => {
      const p = path.join(fakeDir, key);
      if (!fs.existsSync(p)) return false;
      fs.rmSync(p);
      return true;
    },
    clearAll: () => {
      const names = fs.readdirSync(fakeDir).filter(n => n.endsWith('.json'));
      for (const n of names) fs.rmSync(path.join(fakeDir, n));
      return names.length;
    },
    sweep: () => {
      const now = Date.now();
      const names = fs.readdirSync(fakeDir).filter(n => n.endsWith('.json'));
      const expired = names.filter(n => now - fs.statSync(path.join(fakeDir, n)).mtimeMs > 60_000);
      for (const n of expired) fs.rmSync(path.join(fakeDir, n));
      return expired.length;
    },
  });
  registerDataFile({
    id: 'data-fake', label: '测试数据文件',
    list: () => [{ key: 'fake.json', bytes: fs.statSync(path.join(fakeDir, 'fake.json')).size }],
    read: (name) => {
      if (name !== 'fake.json') return { ok: false, code: 404, error: '文件不存在' };
      const content = fs.readFileSync(path.join(fakeDir, 'fake.json'), 'utf8');
      return { ok: true, bytes: Buffer.byteLength(content), content };
    },
  });
  registerCounter({ id: 'counter-fake', label: '测试计数器', count: () => 42 });
}

/** 测试涉及的全部 env 键：用例开始前先清除，防并发文件残留污染 */
const ENV_KEYS = ['LICENSE_ENFORCE', 'LICENSE_JWT_SECRET', 'LICENSE_DATA_FILE', 'ADMIN_TOKEN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'NODE_ENV', 'CONFIG_FILE'] as const;

/** 快照并还原 process.env 相关变量（先清全部关键键，再应用 patch；值 undefined 表示删除） */
function withEnv(patch: NodeJS.ProcessEnv, fn: () => Promise<void>): Promise<void> {
  const saved = new Map<string, string | undefined>();
  for (const k of ENV_KEYS) saved.set(k, process.env[k]);
  for (const k of ENV_KEYS) delete process.env[k];
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return fn().finally(() => {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(adminRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

/** 管理环境：临时数据文件 + 临时 config.json（直配令牌模式） */
const adminEnv = () => {
  saveConfig({ admin: { token: 'test-admin-token-123' }, license: { jwtSecret: SECRET, enforce: false } }, tmpConfig);
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
};

describe('cache_admin 聚合层', () => {
  it('注册表冒烟：内置磁盘 3 区 + 数据文件 7 项 + 计数器 1 项，外加 4 类 fake 分区', () => {
    const o = getStorageOverview();
    expect(o.disk.length).toBe(4); // geo/tile/dem + disk-fake
    expect(o.disk.map(d => d.id)).toContain('geo');
    expect(o.data.length).toBe(8); // 7 内置 + data-fake
    expect(o.data.filter(d => d.id.startsWith('data-')).length).toBe(7);
    expect(o.counter.length).toBe(2); // verify-code + counter-fake
    expect(o.counter.map(c => c.id)).toContain('verify-code');
    expect(o.mem.map(m => m.id)).toEqual(['mem-fake']); // 内存区由 server.ts 注册，测试环境仅 fake
    const geo = o.disk.find(d => d.id === 'geo');
    expect(geo?.extras?.hitRate).toBeTypeOf('string'); // 命中率以百分比字符串呈现
  });

  it('概览含 4 类 fake 分区统计', () => {
    const o = getStorageOverview();
    expect(o.disk.find(d => d.id === 'disk-fake')).toMatchObject({ files: 4 });
    expect(o.disk.find(d => d.id === 'disk-fake')!.bytes).toBeGreaterThan(0);
    expect(o.mem.find(m => m.id === 'mem-fake')).toMatchObject({ max: 10, ttlMs: 60_000, entries: 2 });
    expect(o.data.find(d => d.id === 'data-fake')).toMatchObject({ files: 1 });
    expect(o.counter.find(c => c.id === 'counter-fake')).toMatchObject({ count: 42 });
  });

  it('枚举：mem 2 键 / disk 4 条 / data 1 条 / counter 空 / ghost 空', () => {
    expect(listEntries('mem-fake').map(e => e.key).sort()).toEqual(['k1', 'k2']);
    expect(listEntries('disk-fake').length).toBe(4);
    expect(listEntries('data-fake').length).toBe(1);
    expect(listEntries('counter-fake')).toEqual([]);
    expect(listEntries('ghost')).toEqual([]);
  });

  it('mem 全路径：详情 → 删除 → 再详情失败 → 清空', () => {
    const d1 = getEntryDetail('mem-fake', 'k1');
    expect(d1).toMatchObject({ ok: true, kind: 'mem' });
    expect(JSON.stringify(d1)).toContain('bazi');
    expect(deleteEntry('mem-fake', 'k1')).toMatchObject({ ok: true, data: { hit: true } });
    expect(getEntryDetail('mem-fake', 'k1').ok).toBe(false);
    expect(clearSection('mem-fake')).toMatchObject({ ok: true, data: { removed: 0 } });
    expect(listEntries('mem-fake')).toEqual([]);
  });

  it('disk 全路径：详情 → 删除（文件消失）→ 清空 → 清扫 0', () => {
    const d1 = getEntryDetail('disk-fake', 'a.json');
    expect(d1).toMatchObject({ ok: true, kind: 'disk' });
    expect((d1 as { meta: CacheEntryMeta }).meta.bytes).toBeGreaterThan(0);
    expect(deleteEntry('disk-fake', 'a.json')).toMatchObject({ ok: true, data: { hit: true } });
    expect(fs.existsSync(path.join(fakeDir, 'a.json'))).toBe(false);
    expect(clearSection('disk-fake')).toMatchObject({ ok: true, data: { removed: 3 } });
    expect(sweepSection('disk-fake')).toMatchObject({ ok: true, data: { removed: 0 } });
  });

  it('磁盘清扫：old.json（70s 前）被移除，a.json 保留', () => {
    expect(sweepSection('disk-fake')).toMatchObject({ ok: true, data: { removed: 1 } });
    expect(fs.existsSync(path.join(fakeDir, 'old.json'))).toBe(false);
    expect(fs.existsSync(path.join(fakeDir, 'a.json'))).toBe(true);
  });

  it('data 区只读：详情可读、删除/清空 403、清扫 400', () => {
    const d1 = getEntryDetail('data-fake', 'fake.json');
    expect(d1).toMatchObject({ ok: true });
    expect('kind' in d1).toBe(false);
    expect(JSON.stringify(d1)).toContain('{"fake":true}');
    expect(deleteEntry('data-fake', 'fake.json')).toMatchObject({ ok: false, code: 403, error: '数据文件区只读，禁止删除' });
    expect(clearSection('data-fake')).toMatchObject({ ok: false, code: 403, error: '数据文件区只读，禁止清空' });
    expect(sweepSection('data-fake')).toMatchObject({ ok: false, code: 400, error: '仅磁盘缓存分区支持清扫' });
  });

  it('counter 只读 + 未知分区 404', () => {
    expect(deleteEntry('counter-fake', 'x')).toMatchObject({ ok: false, code: 403, error: '计数器只读，禁止删除' });
    expect(clearSection('counter-fake')).toMatchObject({ ok: false, code: 403, error: '计数器只读，禁止清空' });
    expect(sweepSection('counter-fake')).toMatchObject({ ok: false, code: 400, error: '仅磁盘缓存分区支持清扫' });
    expect(getEntryDetail('ghost', 'x')).toMatchObject({ ok: false, code: 404, error: '未知分区' });
    expect(deleteEntry('ghost', 'x')).toMatchObject({ ok: false, code: 404 });
    expect(clearSection('ghost')).toMatchObject({ ok: false, code: 404 });
  });
});

describe('/api/admin/cache/* 端点', () => {
  it('GET overview：四区汇总含 fake 注册', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/cache/overview`, { headers: { Authorization: 'Bearer test-admin-token-123' } });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.mem.some((m: { id: string }) => m.id === 'mem-fake')).toBe(true);
        expect(body.disk.some((d: { id: string }) => d.id === 'disk-fake')).toBe(true);
        expect(body.data.length).toBe(8); // 7 内置 + data-fake
        expect(body.counter.length).toBe(2); // verify-code + counter-fake
      }),
    );
  });

  it('GET entries：disk-fake 4 条', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/cache/entries?section=disk-fake`, { headers: { Authorization: 'Bearer test-admin-token-123' } });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.section).toBe('disk-fake');
        expect(body.entries.length).toBe(4);
      }),
    );
  });

  it('GET entry：data-fake 文件内容只读返回', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/cache/entry?section=data-fake&key=fake.json`, { headers: { Authorization: 'Bearer test-admin-token-123' } });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.ok).toBe(true);
        expect(body.content).toBe('{"fake":true}');
      }),
    );
  });

  it('POST delete：磁盘条目删除 + 审计落盘 cache-delete', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/cache/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token-123' },
          body: JSON.stringify({ section: 'disk-fake', key: 'a.json' }),
        });
        expect(resp.status).toBe(200);
        expect(await resp.json()).toEqual({ hit: true });
        expect(fs.existsSync(path.join(fakeDir, 'a.json'))).toBe(false);
        const data = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        const rows = Object.values(data.auditLogs) as Array<{ action: string; target: string }>;
        expect(rows.some(r => r.action === 'cache-delete' && r.target === 'disk-fake:a.json')).toBe(true);
      }),
    );
  });

  it('POST delete：数据文件区只读 403 + 审计 cache-delete-denied', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/cache/delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token-123' },
          body: JSON.stringify({ section: 'data-fake', key: 'fake.json' }),
        });
        expect(resp.status).toBe(403);
        expect((await resp.json()).error).toContain('只读');
        const data = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        const rows = Object.values(data.auditLogs) as Array<{ action: string; target: string }>;
        expect(rows.some(r => r.action === 'cache-delete-denied' && r.target === 'data-fake:fake.json')).toBe(true);
      }),
    );
  });

  it('POST clear：disk-fake 清空 4 项', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/cache/clear`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token-123' },
          body: JSON.stringify({ section: 'disk-fake' }),
        });
        expect(resp.status).toBe(200);
        expect(await resp.json()).toEqual({ removed: 4 });
        expect(fs.readdirSync(fakeDir).filter(n => n.endsWith('.json')).length).toBe(0);
      }),
    );
  });

  it('POST sweep：磁盘清扫 1 项 / 内存区 400', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const ok = await fetch(`${base}/api/admin/cache/sweep`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token-123' },
          body: JSON.stringify({ section: 'disk-fake' }),
        });
        expect(ok.status).toBe(200);
        expect(await ok.json()).toEqual({ removed: 1 });
        const bad = await fetch(`${base}/api/admin/cache/sweep`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer test-admin-token-123' },
          body: JSON.stringify({ section: 'mem-fake' }),
        });
        expect(bad.status).toBe(400);
        expect((await bad.json()).error).toContain('仅磁盘缓存分区');
      }),
    );
  });
});
```

- [ ] **Step 2: 运行测试**

Run: `npx vitest run tests/server/cache_admin.test.ts`
Expected: 15 个用例全部 PASS（聚合层 8 + 端点 7）

- [ ] **Step 3: 提交**

```bash
git add tests/server/cache_admin.test.ts
git commit -m "test(cache): 缓存管理聚合层与 6 端点全链路测试（15 用例）"
```

---

### Task 10: 全量回归验证

**Files:**
- 无代码文件修改（仅验证 + 手动验收）

- [ ] **Step 1: 全量类型检查**

Run: `npx tsc --noEmit`
Expected: EXIT=0（Task 1-9 全部完成后应无新增错误）

- [ ] **Step 2: 全量单测**

Run: `npx vitest run`
Expected: 全部 PASS。重点回归：engine_cache（Task 1 新增 keys/delete 用例）、cache_admin（Task 9 的 15 用例）、geo_cache_store（Task 3 单元管理不影响既有）、admin（Task 6 新端点不影响既有守卫/审计用例）

- [ ] **Step 3: 生产构建**

Run: `npx vite build`
Expected: 构建成功，产物含懒加载 chunk `CachesTab-*.js`（AdminPanel 懒加载生效）

- [ ] **Step 4: 手动验收清单**

启动服务（`npm run dev`）后逐项确认：
1. 后台管理 → 新增「缓存与存储」Tab 正常渲染
2. 磁盘区 3 分区（geo/tile/dem）显示文件数与字节数；geo 额外显示命中率等指标
3. 内存区 3 分区（mem-engine-result/mem-base-chart/mem-audit-snapshot）显示条目数/TTL
4. 数据文件区 7 项只读显示，查看内容可读
5. 计数器区显示 verify-code 计数
6. 枚举/查看详情/删除/清扫/清空操作逐一验证（删除、清空有 confirm 确认）
7. 操作日志 Tab 可见 cache-delete/cache-clear/cache-sweep 记录（含被拒的 *-denied）
8. 数据文件区删除/清空返回 403 提示，操作日志记录 *-denied

- [ ] **Step 5: 提交验证期修复（如无修复可跳过）**

```bash
git add -A
git commit -m "test(cache): 缓存管理面板全链路测试与回归验证"
```
