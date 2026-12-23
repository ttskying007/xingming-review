/**
 * 需求⑥ Task 1.3：风水四模块服务端缓存 key 纯函数测试。
 * 覆盖：key 稳定性（同参键序无关）、不同入参不互相命中、端点前缀隔离、
 * yin 端点 DEM 大数据剔除（demPresent 标记 + demHash 内容指纹）、customPassages 指纹入 key。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import {
  fengshuiCache,
  buildFengshuiCacheKey,
  buildYinCacheKeyBody,
} from '../../server/fengshui_cache';

describe('风水四模块服务端缓存 key（需求⑥）', () => {
  beforeEach(() => {
    fengshuiCache.clear();
  });

  it('相同入参（键序不同）生成相同 key', () => {
    const k1 = buildFengshuiCacheKey('yang', { sitting: '子', facing: '午', floor: 3 });
    const k2 = buildFengshuiCacheKey('yang', { floor: 3, facing: '午', sitting: '子' });
    expect(k1).toBe(k2);
  });

  it('不同入参生成不同 key（不得互相命中）', () => {
    const a = buildFengshuiCacheKey('yang', { sitting: '子', facing: '午' });
    const b = buildFengshuiCacheKey('yang', { sitting: '子', facing: '未' });
    const c = buildFengshuiCacheKey('yang', { sitting: '子', facing: '午', floor: 5 });
    expect(a).not.toBe(b);
    expect(a).not.toBe(c);
  });

  it('key 含引擎缓存版本段（引擎算法变更时递增，防旧结果命中）', () => {
    // 格式：fs:<endpoint>:<版本>:<sha1 指纹>——版本段存在性回归（曾缺失导致骨架化前旧数据命中）
    const k = buildFengshuiCacheKey('yin', { xue: 'test' });
    expect(k).toMatch(/^fs:yin:[^:]+:[0-9a-f]{16}$/);
    // 版本段非空且非指纹
    const [, , version, fingerprint] = k.split(':');
    expect(version.length).toBeGreaterThan(0);
    expect(version).not.toBe(fingerprint);
  });

  it('端点前缀不同 → 即使 body 相同 key 也不同', () => {
    const yang = buildFengshuiCacheKey('yang', { degree: 10 });
    const luopan = buildFengshuiCacheKey('luopan', { degree: 10 });
    expect(yang).not.toBe(luopan);
  });

  it('luopan 度数不同 → key 不同', () => {
    expect(buildFengshuiCacheKey('luopan', { degree: 10 }))
      .not.toBe(buildFengshuiCacheKey('luopan', { degree: 11 }));
  });

  it('qi-flow 户型/坐向不同 → key 不同', () => {
    const fp = { dimensions: { width: 100, height: 80 }, walls: [{ x: 0, y: 0, w: 10, h: 2 }] };
    const k = buildFengshuiCacheKey('qi-flow', { floorPlan: fp, sitting: '子', facing: '午' });
    expect(k).toBe(buildFengshuiCacheKey('qi-flow', { sitting: '子', facing: '午', floorPlan: fp }));
    expect(k).not.toBe(buildFengshuiCacheKey('qi-flow', { floorPlan: fp, sitting: '子', facing: '未' }));
  });

  it('yin key 剔除 DEM 大数据（demPresent 标记代替），同坐标+bbox+resolution+demPresent → 同 key', () => {
    const bigDem = { width: 100, height: 100, data: new Array(10000).fill(12.34), bbox: [1, 2, 3, 4], resolution: 30 };
    const base = { latitude: 30.1234, longitude: 104.5678, bbox: [1, 2, 3, 4], resolution: 30 };
    const bodyA = buildYinCacheKeyBody({ ...base, dem: bigDem });
    const bodyB = buildYinCacheKeyBody({ ...base, dem: bigDem });
    // 剔除后 body 不含 dem 原始数据字段
    expect('dem' in bodyA).toBe(false);
    expect(JSON.stringify(bodyA)).not.toContain('12.34');
    expect(bodyA.demPresent).toBe(1);
    // 相同输入 → 同 key
    expect(buildFengshuiCacheKey('yin', bodyA)).toBe(buildFengshuiCacheKey('yin', bodyB));
    // 有/无 DEM → 不同 key（结果受 DEM 影响）
    const bodyNoDem = buildYinCacheKeyBody({ ...base });
    expect(bodyNoDem.demPresent).toBe(0);
    expect(buildFengshuiCacheKey('yin', bodyA)).not.toBe(buildFengshuiCacheKey('yin', bodyNoDem));
  });

  it('yin customPassages 影响 key（不同条文不互相命中；无条文与有条文也不同）', () => {
    const base = { latitude: 30, longitude: 104, bbox: [1, 2, 3, 4], resolution: 30 };
    const k0 = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base }));
    const k1 = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base, customPassages: [{ id: 'a', text: 'x' }] }));
    const k2 = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base, customPassages: [{ id: 'a', text: 'y' }] }));
    expect(k1).not.toBe(k0);
    expect(k2).not.toBe(k0);
    expect(k1).not.toBe(k2);
  });

  it('yin 同 body 不同 DEM 内容 → key 不同（DEM 内容指纹入 key）', () => {
    const base = { latitude: 30.1234, longitude: 104.5678, bbox: [1, 2, 3, 4], resolution: 30 };
    const mkDem = (data: ArrayLike<number>) => ({ width: 2, height: 2, data, bbox: [1, 2, 3, 4], resolution: 30 });
    // Float32Array 直传（本地/单元测试形态）
    const k1 = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base, dem: mkDem(new Float32Array([10, 20, 30, 40])) }));
    const k2 = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base, dem: mkDem(new Float32Array([10, 20, 30, 41])) }));
    expect(k1).not.toBe(k2);
    // JSON 传输形态（Float32Array → { "0": v, ... } 数字键对象）指纹与直传一致
    const k3 = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base, dem: mkDem({ 0: 10, 1: 20, 2: 30, 3: 40 }) }));
    expect(k3).toBe(k1);
  });

  it('yin 同 bbox+resolution 但 DEM 数据源（metadata.source）不同 → key 不同', () => {
    const base = { latitude: 30.1234, longitude: 104.5678, bbox: [1, 2, 3, 4], resolution: 30 };
    const mkDem = (source: string) => ({ width: 2, height: 2, data: [10, 20, 30, 40], bbox: [1, 2, 3, 4], resolution: 30, metadata: { source } });
    const kCop = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base, dem: mkDem('copernicus-gl30') }));
    const kTer = buildFengshuiCacheKey('yin', buildYinCacheKeyBody({ ...base, dem: mkDem('terrarium') }));
    expect(kCop).not.toBe(kTer);
  });
  it('缓存实例可正常读写/删除（TTL 口径与 engineResultCache 一致）', () => {
    fengshuiCache.set('k1', { ok: 1 });
    expect(fengshuiCache.get('k1')).toEqual({ ok: 1 });
    expect(fengshuiCache.size()).toBe(1);
    expect(fengshuiCache.keys()).toContain('k1');
    expect(fengshuiCache.delete('k1')).toBe(true);
    expect(fengshuiCache.get('k1')).toBeNull();
  });
});
