import { describe, it, expect } from 'vitest';
import { createTtlCache } from '../../server/engine_cache';
import { buildCacheKey, stableStringify } from '../../server/calculate_cache';

describe('engine_cache 命中率统计（C1）', () => {
  it('get 计数 hit/miss，stats 返回累计', () => {
    const c = createTtlCache<number>(5, 60_000);
    expect(c.stats()).toMatchObject({ hits: 0, requests: 0 }); // B3826：stats 增 bytes/evicted/maxBytes

    c.set('a', 1);
    expect(c.get('a')).toBe(1);  // hit
    expect(c.get('b')).toBeNull(); // miss（TTL 或不存在）
    expect(c.stats()).toMatchObject({ hits: 1, requests: 2 });
  });

  it('TTL 过期视为 miss（不误计 hit）', async () => {
    const c = createTtlCache<string>(5, 10); // 10ms TTL
    c.set('k', 'v');
    expect(c.get('k')).toBe('v'); // hit
    await new Promise(r => setTimeout(r, 20));
    expect(c.get('k')).toBeNull(); // 过期 → miss
    expect(c.stats()).toMatchObject({ hits: 1, requests: 2 });
  });

  it('buildCacheKey 覆盖入参（同参同 key，异参异 key）', () => {
    const base = {
      birthDateTime: '1990-01-01T08:00:00', gender: 'male',
      longitude: 116.4, latitude: 39.9, timeZone: 'Asia/Shanghai',
      maritalStatus: 'single',
      config: { systemVersion: '1.0.0' },
    };
    const k1 = buildCacheKey('full', base);
    const k2 = buildCacheKey('full', { ...base, gender: 'female' });
    const k3 = buildCacheKey('bazi', base);
    expect(k1).not.toBe(k2);
    expect(k1).not.toBe(k3);
    expect(buildCacheKey('full', base)).toBe(k1);
  });
});

describe('stableStringify 稳定序列化', () => {
  it('键序无关（对象键排序）', () => {
    expect(stableStringify({ b: 1, a: 2 })).toBe(stableStringify({ a: 2, b: 1 }));
  });
  it('顶层 undefined → 空串', () => {
    expect(stableStringify(undefined)).toBe('');
  });
});
