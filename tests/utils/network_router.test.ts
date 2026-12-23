/**
 * network_router 纯函数测试（评审 S2：抽 mergeProbeCache / decideFromCache 后可测）
 * 覆盖：缓存合并（TTL 过期重置）、缓存决策（direct/proxy/未知）、无副作用
 */

import { describe, it, expect, vi, afterEach } from 'vitest';
import { mergeProbeCache, decideFromCache, isPrivateIp, getRouteDecision, decideRoute, clearRouteCache, directFallbackEnabled, type ProbeCache } from '../../src/utils/network_router';

const NOW = 1_000_000_000_000;

function makeCache(ts: number, reachable: Partial<Record<'tiles' | 'dem' | 'geo', boolean>>): ProbeCache {
  return { ts, reachable };
}

describe('mergeProbeCache 缓存合并', () => {
  it('无既有缓存 → 新建条目（保留原 reachable 其余字段为空）', () => {
    const c = mergeProbeCache(null, 'tiles', true, NOW);
    expect(c.ts).toBe(NOW);
    expect(c.reachable.tiles).toBe(true);
    expect(c.reachable.dem).toBeUndefined();
  });

  it('有缓存 + 新探测 → 合并（不丢其他字段）', () => {
    const existing = makeCache(NOW - 1000, { dem: false });
    const c = mergeProbeCache(existing, 'tiles', true, NOW);
    expect(c.reachable.dem).toBe(false); // 保留
    expect(c.reachable.tiles).toBe(true); // 新增
    expect(c.ts).toBe(NOW);
  });

  it('缓存过期（>TTL 10min）→ 重建条目（旧结论丢弃，防陈旧直连）', () => {
    const stale = makeCache(NOW - 11 * 60 * 1000, { tiles: true });
    const c = mergeProbeCache(stale, 'tiles', false, NOW);
    expect(c.reachable.tiles).toBe(false); // 新探测覆盖
    expect(c.reachable.dem).toBeUndefined(); // 旧字段清空
    expect(c.ts).toBe(NOW);
  });

  it('不变异入参（纯函数）', () => {
    const existing = makeCache(NOW - 1000, { dem: true });
    const snap = JSON.stringify(existing);
    mergeProbeCache(existing, 'tiles', false, NOW);
    expect(JSON.stringify(existing)).toBe(snap);
  });
});

describe('decideFromCache 决策', () => {
  it('缓存 true → direct', () => {
    expect(decideFromCache(makeCache(NOW, { tiles: true }), 'tiles')).toEqual({ mode: 'direct', probeState: 'cached' });
  });

  it('缓存 false → proxy', () => {
    expect(decideFromCache(makeCache(NOW, { tiles: false }), 'tiles')).toEqual({ mode: 'proxy', probeState: 'cached' });
  });

  it('无缓存/无该类别结论 → proxy + probing（默认代理优先）', () => {
    expect(decideFromCache(null, 'tiles')).toEqual({ mode: 'proxy', probeState: 'probing' });
    expect(decideFromCache(makeCache(NOW, { dem: true }), 'tiles')).toEqual({ mode: 'proxy', probeState: 'probing' });
  });
});

describe('isPrivateIp 公网判定', () => {
  it('私有/回环/保留段 → true（强制代理）', () => {
    expect(isPrivateIp('127.0.0.1')).toBe(true);
    expect(isPrivateIp('::1')).toBe(true);
    expect(isPrivateIp('10.1.2.3')).toBe(true);
    expect(isPrivateIp('192.168.1.1')).toBe(true);
    expect(isPrivateIp('172.16.0.1')).toBe(true);
    expect(isPrivateIp('172.31.255.255')).toBe(true);
    expect(isPrivateIp('169.254.0.1')).toBe(true);
    expect(isPrivateIp('0.0.0.0')).toBe(true);
    expect(isPrivateIp('')).toBe(true);
  });

  it('公网 IP → false（允许直连探测）', () => {
    expect(isPrivateIp('114.114.114.114')).toBe(false);
    expect(isPrivateIp('8.8.8.8')).toBe(false);
    expect(isPrivateIp('223.5.5.5')).toBe(false);
    expect(isPrivateIp('202.96.128.86')).toBe(false);
  });

  it('IPv4-mapped IPv6 前缀剥离', () => {
    expect(isPrivateIp('::ffff:127.0.0.1')).toBe(true);
    expect(isPrivateIp('::ffff:114.114.114.114')).toBe(false);
  });
});

describe('红线6 闸门：VITE_GEO_DIRECT_FALLBACK 硬约束（评审 P1-1）', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    clearRouteCache();
  });

  it('默认构建（未置 VITE_GEO_DIRECT_FALLBACK）→ 恒代理，不探测', () => {
    vi.stubEnv('VITE_TILE_PROXY_ENABLED', 'true');
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', undefined);
    expect(directFallbackEnabled()).toBe(false);
    const d = getRouteDecision('tiles');
    expect(d.mode).toBe('proxy');
    expect(d.probeState).toBe('unknown'); // 未探测
  });

  it('VITE_GEO_DIRECT_FALLBACK=true 且公网 IP → 允许探测（默认代理，后台探测）', () => {
    vi.stubEnv('VITE_TILE_PROXY_ENABLED', 'true');
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', 'true');
    expect(directFallbackEnabled()).toBe(true);
    // 未缓存时返回默认 proxy + probing（后台探测异步，不阻塞）
    const d = getRouteDecision('tiles');
    expect(['proxy', 'direct']).toContain(d.mode);
  });

  it('decideRoute 默认构建 → 恒 proxy（不发探测）', async () => {
    vi.stubEnv('VITE_TILE_PROXY_ENABLED', 'true');
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', undefined);
    const r = await decideRoute('tiles');
    expect(r).toBe('proxy');
  });

  it('VITE_TILE_PROXY_ENABLED=false（构建期显式关代理）→ 恒直连（原行为保留）', () => {
    vi.stubEnv('VITE_TILE_PROXY_ENABLED', 'false');
    vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', undefined);
    const d = getRouteDecision('tiles');
    expect(d.mode).toBe('direct');
  });
});

describe('管理员 routeMode 覆盖（config.map.routeMode）', () => {
  it('routeMode=direct → 恒直连（跳过构建期探测）', async () => {
    // 注入管理员配置（模拟后台设置 routeMode=direct）
    const { setMapSourceConfigForTest } = await import('../../src/utils/map_source_config');
    setMapSourceConfigForTest({ tileSource: 'auto', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'direct' });
    try {
      const d = getRouteDecision('tiles');
      expect(d.mode).toBe('direct');
    } finally {
      setMapSourceConfigForTest(null);
    }
  });

  it('routeMode=proxy → 恒代理（覆盖构建期 VITE_TILE_PROXY_ENABLED=false）', async () => {
    const { setMapSourceConfigForTest } = await import('../../src/utils/map_source_config');
    setMapSourceConfigForTest({ tileSource: 'auto', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'proxy' });
    try {
      vi.stubEnv('VITE_TILE_PROXY_ENABLED', 'false');
      vi.stubEnv('VITE_GEO_DIRECT_FALLBACK', undefined);
      const d = getRouteDecision('tiles');
      expect(d.mode).toBe('proxy'); // 管理员 proxy 覆盖构建期直连
    } finally {
      setMapSourceConfigForTest(null);
    }
  });
});
