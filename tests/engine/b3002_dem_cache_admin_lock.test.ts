/**
 * B3002 缓存管理面拆分锁（性能 goal 第三批）
 *
 * 背景：cache_service.getCacheOverview 与 clear_cache（设置抽屉链路）此前引用
 * dem_client/geospatial_fetch——两模块被 /fengshui/ 通配归入 engine-fengshui 大
 * chunk，其静态依赖闭包（passages-data/engine-bazi/three-vendor/tieban-clauses）
 * 实测把「打开设置抽屉」的下载面推到 11.9MB/21 chunks，其中 ~8.8MB 仅服务于
 * 「读 DEM 条数 + 清缓存」两个管理动作。
 *
 * 修复：新建 dem_cache_admin.ts（零引擎依赖管理面）——
 *   - IndexedDB fengshui-dem-cache/dem-grids 的 count+clear（自持常量，与 dem_client 钉齐）
 *   - localStorage fs_osm_* 计数+清理（前缀与 geospatial_fetch 钉齐）
 *   - 内存层经 registerMemoryClearHook 由引擎模块注册清理（未加载=空，语义等价）
 *   - cache_service/clear_cache 全部改指 admin 模块
 *
 * 锁面：
 *   ① admin 模块源码零引擎 import（防回引 engine-fengshui 链）
 *   ② cache_service/clear_cache 源码不再引 dem_client/geospatial_fetch
 *   ③ DB 常量/前缀与 dem_client、geospatial_fetch 源码文本钉齐（防 schema 漂移）
 *   ④ 钩子注册在位（引擎模块侧）
 *   ⑤ dist（build 后）admin chunk 独立存在且 <100KB，SettingsDrawer 链不含引擎大 chunk
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(__dirname, '../..');
const adminSrc = readFileSync(resolve(root, 'src/engine/fengshui/dem_cache_admin.ts'), 'utf-8');
const demClientSrc = readFileSync(resolve(root, 'src/engine/fengshui/dem_client.ts'), 'utf-8');
const geoFetchSrc = readFileSync(resolve(root, 'src/engine/fengshui/geospatial_fetch.ts'), 'utf-8');
const cacheServiceSrc = readFileSync(resolve(root, 'src/utils/cache_service.ts'), 'utf-8');
const clearCacheSrc = readFileSync(resolve(root, 'src/utils/clear_cache.ts'), 'utf-8');

describe('B3002 缓存管理面拆分锁', () => {
  it('① dem_cache_admin 源码零引擎依赖（只允许 node 类型/自身族注释，禁止 import 引擎文件）', () => {
    // admin 模块不允许静态 import 任何 fengshui 引擎模块（防回引大 chunk）
    const imports = [...adminSrc.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m => m[1]);
    const engineImports = imports.filter(p => /dem_client|geospatial_fetch|\/yang\/|\/yin\/|terrain|types/.test(p));
    expect(engineImports, `dem_cache_admin 违规引擎 import: ${engineImports.join(',')}`).toEqual([]);
  });

  it('② cache_service / clear_cache 已改指 dem_cache_admin，不再引 dem_client/geospatial_fetch', () => {
    expect(cacheServiceSrc).toMatch(/dem_cache_admin/);
    expect(cacheServiceSrc).toMatch(/getDemCacheAdminStats/);
    expect(cacheServiceSrc).toMatch(/getGeoSpatialAdminStats/);
    expect(cacheServiceSrc).not.toMatch(/from\s+['"][^'"]*dem_client['"]/);
    expect(cacheServiceSrc).not.toMatch(/import\(\s*['"][^'"]*dem_client/);
    expect(cacheServiceSrc).not.toMatch(/from\s+['"][^'"]*geospatial_fetch['"]/);
    expect(cacheServiceSrc).not.toMatch(/import\(\s*['"][^'"]*geospatial_fetch/);

    expect(clearCacheSrc).toMatch(/clearGeoSpatialAdminCache/);
    expect(clearCacheSrc).toMatch(/clearDemCacheAdmin/);
    expect(clearCacheSrc).not.toMatch(/from\s+['"][^'"]*geospatial_fetch['"]/);
    expect(clearCacheSrc).not.toMatch(/from\s+['"][^'"]*dem_client['"]/);
  });

  it('③ admin 自持常量与 dem_client / geospatial_fetch 源码钉齐（防 schema 漂移）', () => {
    // DB_NAME / DB_STORE
    expect(demClientSrc).toMatch(/const DB_NAME = 'fengshui-dem-cache';/);
    expect(demClientSrc).toMatch(/const DB_STORE = 'dem-grids';/);
    expect(adminSrc).toMatch(/const DB_NAME = 'fengshui-dem-cache';/);
    expect(adminSrc).toMatch(/const DB_STORE = 'dem-grids';/);
    // DB_VERSION=2（admin 自持字面量须与 dem_client 的 DEM_DB_VERSION 导出一致）
    expect(demClientSrc).toMatch(/export const DEM_DB_VERSION = 2;/);
    expect(adminSrc).toMatch(/const DB_VERSION = 2;/);
    // localStorage 前缀
    expect(geoFetchSrc).toMatch(/const LS_PREFIX = 'fs_osm_';/);
    expect(adminSrc).toMatch(/const LS_PREFIX = 'fs_osm_';/);
  });

  it('④ 引擎模块注册内存清理钩子在位（dem_client MEMORY_CACHE / geospatial_fetch memCache+failCache）', () => {
    expect(demClientSrc).toMatch(/registerMemoryClearHook\(\(\) => \{ MEMORY_CACHE\.clear\(\); \}\)/);
    expect(geoFetchSrc).toMatch(/registerMemoryClearHook\(\(\) => \{ memCache\.clear\(\); failCache\.clear\(\); \}\)/);
    expect(adminSrc).toMatch(/export function registerMemoryClearHook/);
  });

  it('⑤ admin 模块功能冒烟：Node 环境下统计降级（localStorage/indexedDB 不可用语义）', async () => {
    const admin = await import('../../src/engine/fengshui/dem_cache_admin');
    // Node 环境：localStorage undefined → 0 条/24h
    const geo = admin.getGeoSpatialAdminStats();
    expect(geo).toEqual({ entries: 0, ttlHours: 24 });
    // Node 环境：indexedDB undefined → null（调用方保持 demEntries:null 诚实标注）
    const dem = await admin.getDemCacheAdminStats();
    expect(dem).toBeNull();
    // 清理 no-op 不抛
    await expect(admin.clearDemCacheAdmin()).resolves.toBeUndefined();
    expect(() => admin.clearGeoSpatialAdminCache()).not.toThrow();
    // 钩子注册/执行不抛（unregister 不需要——测试环境模块单例）
    expect(() => admin.registerMemoryClearHook(() => {})).not.toThrow();
  });

  it('⑥ dist（build 后）：dem-cache-admin 独立 chunk 存在且 <100KB（manualChunks B3002 规则在位）', () => {
    const distAssets = resolve(root, 'dist/assets');
    if (!existsSync(distAssets)) throw new Error('dist/assets 不存在（先 npm run build）');
    const files = readdirSync(distAssets).filter(f => f.startsWith('dem-cache-admin') && f.endsWith('.js') && !f.endsWith('.map.js'));
    expect(files, 'dem-cache-admin-*.js chunk 应存在（vite.config.ts manualChunks B3002 规则）').toHaveLength(1);
    const size = statSync(resolve(distAssets, files[0])).size;
    expect(size, `dem-cache-admin chunk 应 <100KB（实测 ${size}B）`).toBeLessThan(100 * 1024);
    // vite.config.ts 源码规则防回退
    const cfg = readFileSync(resolve(root, 'vite.config.ts'), 'utf-8');
    expect(cfg).toMatch(/fengshui\/dem_cache_admin[\s\S]{0,60}dem-cache-admin/);
  });

  it('⑦ dist（build 后）：SettingsDrawer chunk 静态 import 闭包不含引擎/条文/3D 大 chunk', () => {
    const distAssets = resolve(root, 'dist/assets');
    if (!existsSync(distAssets)) throw new Error('dist/assets 不存在（先 npm run build）');
    const files = readdirSync(distAssets).filter(f => f.endsWith('.js') && !f.endsWith('.map.js'));
    // B4014：`find()` 会取到保留策略旧副本 ⇒ 按 mtime 取最新
    const drawer = files
      .filter(f => f.startsWith('SettingsDrawer') && f.endsWith('.js'))
      .map(f => ({ f, t: statSync(resolve(distAssets, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t)[0]?.f;
    expect(drawer, 'SettingsDrawer chunk 应存在').toBeTruthy();
    // BFS 静态 import 闭包
    const seen = new Set<string>();
    const stack = [drawer!];
    while (stack.length) {
      const cur = stack.pop()!;
      if (seen.has(cur)) continue;
      seen.add(cur);
      const src = readFileSync(resolve(distAssets, cur), 'utf-8');
      const head = src.slice(0, 6000);
      for (const m of head.matchAll(/from"\.\/([\w.-]+\.js)"/g)) {
        if (files.includes(m[1]) && !seen.has(m[1])) stack.push(m[1]);
      }
    }
    const banned = ['engine-fengshui', 'engine-bazi', 'fengshui-passages-data', 'tieban-clauses-data', 'three-vendor', 'engine-clause-events'];
    const offending = [...seen].filter(f => banned.some(b => f.startsWith(b)));
    expect(offending, `设置抽屉静态链含引擎大 chunk: ${offending.join(',')}`).toEqual([]);
  });
});
