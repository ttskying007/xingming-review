import { describe, it, expect, beforeEach } from 'vitest';
import {
  getStorageOverview, listEntries, getEntryDetail, deleteEntry, clearSection, sweepSection,
  registerMemoryCache, registerDiskCache, resetCacheAdminForTest,
} from '../../server/cache_admin';

// 缓存管理聚合层：磁盘/内存/数据文件/计数器四区注册表
// 与概览/枚举/详情/删除/清空/清扫全链路。
// 隔离策略：beforeEach 重置注册表；写操作一律使用测试自注册的假分区，
// 不触碰真实 geo/tile/dem 磁盘缓存与数据文件。
describe('cache_admin 聚合层', () => {
  beforeEach(() => {
    resetCacheAdminForTest();
  });

  // ─── 内置注册 ───

  it('概览返回四区数组结构', () => {
    const o = getStorageOverview();
    expect(Array.isArray(o.mem)).toBe(true);
    expect(Array.isArray(o.disk)).toBe(true);
    expect(Array.isArray(o.data)).toBe(true);
    expect(Array.isArray(o.counter)).toBe(true);
  });

  it('内置磁盘缓存注册 geo/tile/dem 3 区', () => {
    const ids = getStorageOverview().disk.map(d => d.id);
    expect(ids).toContain('geo');
    expect(ids).toContain('tile');
    expect(ids).toContain('dem');
  });

  it('内置数据文件注册不少于 7 项（data- 前缀）', () => {
    const data = getStorageOverview().data;
    expect(data.length).toBeGreaterThanOrEqual(7);
    expect(data.every(d => d.id.startsWith('data-'))).toBe(true);
  });

  it('内置计数器注册 verify-code', () => {
    const counters = getStorageOverview().counter;
    expect(counters.some(c => c.id === 'verify-code')).toBe(true);
  });

  it('磁盘区 stats 含 files/bytes 字段', () => {
    for (const d of getStorageOverview().disk) {
      expect(typeof d.files).toBe('number');
      expect(typeof d.bytes).toBe('number');
    }
  });

  // ─── 内存区全链路 ───

  it('registerMemoryCache 后概览出现该分区且 size 正确', () => {
    const values = new Map<string, string>([['k1', 'v1'], ['k2', 'v2']]);
    registerMemoryCache({
      id: 'mem-test',
      label: '测试内存缓存',
      max: 10,
      ttlMs: 60_000,
      size: () => values.size,
      keys: () => [...values.keys()],
      get: (k) => values.get(k),
      delete: (k) => values.delete(k),
      clear: () => values.clear(),
    });
    const mem = getStorageOverview().mem.find(m => m.id === 'mem-test');
    expect(mem).toBeDefined();
    expect(mem!.entries).toBe(2);
    expect(mem!.max).toBe(10);
    expect(mem!.ttlMs).toBe(60_000);
  });

  it('listEntries 内存区返回全部 key（limit 生效）', () => {
    const values = new Map<string, number>([['a', 1], ['b', 2], ['c', 3]]);
    registerMemoryCache({
      id: 'mem-limit', label: 'L', max: 10, ttlMs: 60_000,
      size: () => values.size, keys: () => [...values.keys()],
      get: (k) => values.get(k), delete: (k) => values.delete(k), clear: () => values.clear(),
    });
    expect(listEntries('mem-limit').map(e => e.key).sort()).toEqual(['a', 'b', 'c']);
    expect(listEntries('mem-limit', 2)).toHaveLength(2);
  });

  it('listEntries 未知分区返回空数组', () => {
    expect(listEntries('no-such-section')).toEqual([]);
  });

  it('getEntryDetail 内存条目返回 kind=mem 与内容摘要', () => {
    const values = new Map<string, object>([['obj', { a: 1, b: 'x' }]]);
    registerMemoryCache({
      id: 'mem-detail', label: 'D', max: 10, ttlMs: 60_000,
      size: () => values.size, keys: () => [...values.keys()],
      get: (k) => values.get(k), delete: (k) => values.delete(k), clear: () => values.clear(),
    });
    const r = getEntryDetail('mem-detail', 'obj');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.kind).toBe('mem');
      expect(r.content).toContain('a');
      expect(r.meta.key).toBe('obj');
    }
  });

  it('getEntryDetail 内存条目不存在返回 ok:false', () => {
    registerMemoryCache({
      id: 'mem-empty', label: 'E', max: 10, ttlMs: 60_000,
      size: () => 0, keys: () => [], get: () => null, delete: () => false, clear: () => {},
    });
    const r = getEntryDetail('mem-empty', 'missing');
    expect(r.ok).toBe(false);
  });

  it('getEntryDetail 内存大值内容截断（超过 2000 字符）', () => {
    const big = 'x'.repeat(5000);
    const values = new Map<string, string>([['big', big]]);
    registerMemoryCache({
      id: 'mem-big', label: 'B', max: 10, ttlMs: 60_000,
      size: () => values.size, keys: () => [...values.keys()],
      get: (k) => values.get(k), delete: (k) => values.delete(k), clear: () => values.clear(),
    });
    const r = getEntryDetail('mem-big', 'big');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.content!.length).toBeLessThanOrEqual(2000 + 50);
      expect(r.content).toContain('已截断');
    }
  });

  it('getEntryDetail 未知分区返回 404', () => {
    const r = getEntryDetail('nope', 'k');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(404);
  });

  it('deleteEntry 内存命中删除', () => {
    const values = new Map<string, number>([['a', 1]]);
    registerMemoryCache({
      id: 'mem-del', label: 'X', max: 10, ttlMs: 60_000,
      size: () => values.size, keys: () => [...values.keys()],
      get: (k) => values.get(k), delete: (k) => values.delete(k), clear: () => values.clear(),
    });
    const r = deleteEntry('mem-del', 'a');
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.hit).toBe(true);
    expect(values.size).toBe(0);
    const miss = deleteEntry('mem-del', 'ghost');
    expect(miss.ok).toBe(true);
    if (miss.ok) expect(miss.data.hit).toBe(false);
  });

  it('deleteEntry 数据文件区只读返回 403', () => {
    const r = deleteEntry('data-license', 'whatever');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(403);
  });

  it('clearSection 内存清空', () => {
    const values = new Map<string, number>([['a', 1], ['b', 2]]);
    registerMemoryCache({
      id: 'mem-clr', label: 'C', max: 10, ttlMs: 60_000,
      size: () => values.size, keys: () => [...values.keys()],
      get: (k) => values.get(k), delete: (k) => values.delete(k), clear: () => values.clear(),
    });
    const r = clearSection('mem-clr');
    expect(r.ok).toBe(true);
    expect(values.size).toBe(0);
  });

  it('clearSection 计数器只读返回 403', () => {
    const r = clearSection('verify-code');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(403);
  });

  // ─── 假磁盘区全链路（不触碰真实缓存） ───

  it('磁盘分区 delete/clear/sweep 全链路', () => {
    let files = 2;
    registerDiskCache({
      id: 'fake-disk', label: '假磁盘缓存', ttlMs: 3600_000,
      stats: () => ({ files, bytes: files * 100 }),
      list: () => [{ key: `f${files}`, bytes: 100, mtimeMs: Date.now(), ageMs: 0 }],
      deleteEntry: (key) => {
        if (key === 'f2') { files -= 1; return true; }
        return false;
      },
      clearAll: () => { const n = files; files = 0; return n; },
      sweep: () => { const n = files; files = 0; return n; },
    });
    // 概览
    const o = getStorageOverview().disk.find(d => d.id === 'fake-disk')!;
    expect(o.files).toBe(2);
    expect(o.bytes).toBe(200);
    // 枚举
    expect(listEntries('fake-disk').length).toBe(1);
    // 详情
    const detail = getEntryDetail('fake-disk', 'f2');
    expect(detail.ok).toBe(true);
    if (detail.ok && 'kind' in detail) expect(detail.kind).toBe('disk');
    // 删除
    const del = deleteEntry('fake-disk', 'f2');
    expect(del.ok).toBe(true);
    if (del.ok) expect(del.data.hit).toBe(true);
    // 清扫
    const sw = sweepSection('fake-disk');
    expect(sw.ok).toBe(true);
    if (sw.ok) expect(sw.data.removed).toBe(1);
    // 清空
    const clr = clearSection('fake-disk');
    expect(clr.ok).toBe(true);
    if (clr.ok) expect(clr.data.removed).toBe(0);
  });

  it('sweepSection 无清扫逻辑的磁盘分区返回 400', () => {
    registerDiskCache({
      id: 'fake-no-sweep', label: '无清扫', ttlMs: 3600_000,
      stats: () => ({ files: 0, bytes: 0 }),
      list: () => [], deleteEntry: () => false, clearAll: () => 0,
    });
    const r = sweepSection('fake-no-sweep');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(400);
  });

  it('sweepSection 非磁盘分区返回 400', () => {
    const r = sweepSection('mem-test');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe(400);
  });
});


// ─── 分类归纳（需求⑥ Task 1.5：缓存数据归纳分类） ───

describe('cache_admin 分类归纳', () => {
  beforeEach(() => { resetCacheAdminForTest(); });

  it('概览含 categories 五分类', () => {
    const o = getStorageOverview();
    expect(Array.isArray(o.categories)).toBe(true);
    const ids = o.categories.map(c => c.id);
    expect(ids).toContain('engine-result');
    expect(ids).toContain('base-chart');
    expect(ids).toContain('audit-snapshot');
    expect(ids).toContain('fengshui');
    expect(ids).toContain('map-data');
  });


  it('内存实例注册后分类计数与 TTL 聚合正确', () => {
    const mk = (id: string, n: number) => registerMemoryCache({
      id, label: id, max: 50, ttlMs: 600_000,
      size: () => n, keys: () => [], get: () => null, delete: () => false, clear: () => {},
    });
    mk('mem-engine-result', 2);
    mk('mem-base-chart', 1);
    mk('mem-audit-snapshot', 3);
    mk('mem-fengshui', 4);
    const cats = Object.fromEntries(getStorageOverview().categories.map(c => [c.id, c]));
    expect(cats['engine-result'].count).toBe(2);
    expect(cats['base-chart'].count).toBe(1);
    expect(cats['audit-snapshot'].count).toBe(3);
    expect(cats['fengshui'].count).toBe(4);
    expect(cats['engine-result'].ttlMs).toBe(600_000);
  });


  it('磁盘三区 geo/tile/dem 归入 map-data 并聚合文件数与字节', () => {
    const o = getStorageOverview();
    const disk = Object.fromEntries(o.disk.map(d => [d.id, d]));
    const map = o.categories.find(c => c.id === 'map-data')!;
    expect(map.members).toContain('geo');
    expect(map.members).toContain('tile');
    expect(map.members).toContain('dem');
    expect(map.bytes).toBe(disk['geo'].bytes + disk['tile'].bytes + disk['dem'].bytes);
    expect(map.count).toBeGreaterThanOrEqual(disk['geo'].files + disk['tile'].files + disk['dem'].files);
  });


  it('map-data 分类包含地理代理响应缓存 mem-geo-proxy', () => {
    const o = getStorageOverview();
    const gp = o.mem.find(m => m.id === 'mem-geo-proxy');
    expect(gp).toBeDefined();
    if (!gp) return;
    expect(gp.max).toBe(40);
    expect(gp.ttlMs).toBe(30 * 60 * 1000);
    const map = o.categories.find(c => c.id === 'map-data')!;
    expect(map.members).toContain('mem-geo-proxy');
  });
  it('map-data mixed 分类 ttlMs 取磁盘成员最长 TTL（30 天）而非内存 30 分钟', () => {
    registerMemoryCache({
      id: 'mem-engine-result', label: 'E', max: 50, ttlMs: 600_000,
      size: () => 0, keys: () => [], get: () => null, delete: () => false, clear: () => {},
    });
    const o = getStorageOverview();
    const map = o.categories.find(c => c.id === 'map-data')!;
    expect(map.kind).toBe('mixed');
    // geo/tile 24h、dem 30d → 语义：磁盘成员最长 TTL 30d（不再误显示内存 30 分钟）
    expect(map.ttlMs).toBe(30 * 24 * 60 * 60 * 1000);
    // 纯内存分类（engine-result）仍取内存 TTL
    const eng = o.categories.find(c => c.id === 'engine-result')!;
    expect(eng.ttlMs).toBe(600_000);
  });
  it('getStorageOverview 分区视图与分类聚合共享同一份磁盘 stats（每区仅扫描 1 次）', () => {
    let calls = 0;
    let files = 0;
    registerDiskCache({
      id: 'geo', label: '统计计数器盘（模拟磁盘扫描成本）', ttlMs: 60_000,
      stats: () => { calls += 1; files += 1; return { files, bytes: files * 100 }; },
      list: () => [], deleteEntry: () => false, clearAll: () => 0,
    });
    const o = getStorageOverview();
    // 修复前：分区视图 r.stats() 与分类聚合 d.stats() 各触发一次磁盘扫描 → calls === 2
    expect(calls).toBe(1);
    const diskBytes = o.disk.reduce((sum, d) => sum + (d.bytes ?? 0), 0);
    const diskFiles = o.disk.reduce((sum, d) => sum + d.files, 0);
    const map = o.categories.find(c => c.id === 'map-data')!;
    // 分类聚合复用同一份结果：字节数与分区视图总和一致（重复扫描会使 map.bytes 偏大）
    expect(map.bytes).toBe(diskBytes);
    // 含内存成员 mem-geo-proxy 计数，故 >= 磁盘文件数
    expect(map.count).toBeGreaterThanOrEqual(diskFiles);
  });

});

