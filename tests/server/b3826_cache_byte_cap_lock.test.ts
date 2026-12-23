/**
 * B3826 — 缓存按**字节**淘汰（不只按条数），并把占用暴露到 `/api/health.caches`
 *
 * 由来：实测 3 次完整分析 RSS 350MB → 1,031MB（≈+200MB/次），当时只有"条数上限"，
 * "一条报告多大 / 总共吃了多少"没有任何数能回答。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { createTtlCache, estimateEntryBytes } from '../../server/engine_cache';

describe('B3826 缓存字节上限', () => {
  it('锁1（行为·估算）：字符串/二进制/对象三种口径', () => {
    expect(estimateEntryBytes('abc')).toBe(6);                 // UTF-16
    expect(estimateEntryBytes(new ArrayBuffer(128))).toBe(128);
    expect(estimateEntryBytes(new Uint8Array(64))).toBe(64);
    expect(estimateEntryBytes({ a: 'x' })).toBe(JSON.stringify({ a: 'x' }).length * 2);
    expect(estimateEntryBytes(undefined)).toBe(0);
  });

  it('锁2（行为）：超过字节上限时从最旧开始淘汰，且 bytes 记账正确', () => {
    const c = createTtlCache<string>(50, 10 * 60 * 1000, { maxBytes: 100 }); // 每条约 20 字节
    for (let i = 0; i < 10; i++) c.set('k' + i, 'x'.repeat(10)); // 每条 20B
    const st = c.stats();
    expect(st.bytes).toBeLessThanOrEqual(100);
    expect(st.size ?? c.size()).toBeGreaterThan(0);
    expect(c.size()).toBeLessThanOrEqual(5);        // 100/20 = 5
    expect(st.evicted).toBeGreaterThanOrEqual(5);
    // 最旧的被淘汰、最新的命中
    expect(c.get('k0')).toBeNull();
    expect(c.get('k9')).not.toBeNull();
    expect(st.maxBytes).toBe(100);
  });

  it('锁3（行为）：条数上限仍然生效（两条规则取更严）', () => {
    const c = createTtlCache<number>(2, 10 * 60 * 1000, { maxBytes: 10 * 1024 * 1024 });
    c.set('a', 1); c.set('b', 2); c.set('c', 3);
    expect(c.size()).toBe(2);
    expect(c.get('a')).toBeNull();
  });

  it('锁4（行为）：重设同一 key 不会重复计字节；delete/clear 归零', () => {
    const c = createTtlCache<string>(10, 60_000, { maxBytes: 10_000 });
    c.set('k', 'x'.repeat(100));
    const first = c.stats().bytes;
    c.set('k', 'x'.repeat(100));
    expect(c.stats().bytes).toBe(first);
    expect(c.delete('k')).toBe(true);
    expect(c.stats().bytes).toBe(0);
    c.set('k2', 'y'.repeat(50));
    c.clear();
    expect(c.stats().bytes).toBe(0);
  });

  it('锁5：生产接线（engine 256MB / fengshui 384MB）+ health.caches + 巡检 >=80% WARN', () => {
    const server = fs.readFileSync('server.ts', 'utf8');
    expect(server).toContain('createTtlCache<any>(12, 10 * 60 * 1000, { maxBytes: 256 * 1024 * 1024 })');
    expect(server).toContain('caches: {');
    const fsc = fs.readFileSync('server/fengshui_cache.ts', 'utf8');
    expect(fsc).toContain('{ maxBytes: 384 * 1024 * 1024 }');
    const patrol = fs.readFileSync('scripts/health_patrol.mjs', 'utf8');
    expect(patrol).toContain("'cache_bytes_high'");
    expect(patrol).toContain('PATROL_CACHE_BYTES_PCT');
  });
});
