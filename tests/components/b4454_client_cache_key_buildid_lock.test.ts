// @vitest-environment jsdom
/**
 * B4454 —— 阴宅**客户端缓存键不含版本**（引擎改了，页面仍命中旧报告）
 *
 * 现场（2026-11-13）：服务端已 bump 引擎缓存版本（B4452 让龙脉收尾到穴、`endGapFilled` 透出），
 * 而页面读到的报告仍是旧的：`dragonRoute` 末点与穴相差 **11km**、无 `endGapFilled` 字段。
 * 根因：`buildYinClientCacheKey()` 只含 坐标/半径/分辨率/DEM 源/自定义条文/环境要素/评估点 ——
 * **没有任何"算法版本"维度**，而内存缓存 1h、持久缓存 **30 天**。
 * ⇒ 与 B4432（服务端 7 批没 bump）同族，只是这次在**客户端**。
 *
 * 处置：把页面构建号（`<meta name="build-id">`，每次部署都变）并入键；取不到用 `'nobuild'`（退回旧行为不崩）。
 *
 * 判据：
 *  ① 键里含 `:b<buildId>`；meta 存在时取前 24 字符；缺失/异常回落 `nobuild`；
 *  ② **反证**：两把不同 buildId 的键必须不同（否则等于没加）；同一 buildId 两次必须相同（幂等）；
 *  ③ 其它维度仍生效（换半径/评估点会改变键）——防止"加 buildId 时把原有维度弄丢"。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { buildYinClientCacheKey } from '../../src/components/panels/yin/useYinAnalysis';

const baseParams = {
  lat: 34.3814, lng: 109.2542, radiusKm: 2,
  gridSize: 'standard' as const, resolution: 30, demSource: 'auto' as const,
};

const setMeta = (id: string) => {
  const m = document.createElement('meta');
  m.setAttribute('name', 'build-id');
  m.setAttribute('content', id);
  document.head.appendChild(m);
  return m;
};

describe('B4454 客户端缓存键含构建号', () => {
  let node: HTMLMetaElement | null = null;
  beforeEach(() => { node = null; });
  afterEach(() => { node?.remove(); });

  it('① meta 存在 ⇒ 键含 :b<id>（截断 24 字符）', () => {
    node = setMeta('abcdef0123456789abcdef0123456789EXTRA');
    const key = buildYinClientCacheKey(baseParams);
    expect(key).toContain(':babcdef0123456789abcdef');
    expect(key).not.toContain('EXTRA');
  });

  it('① 缺 meta ⇒ 回落 nobuild（不抛错）', () => {
    expect(buildYinClientCacheKey(baseParams)).toContain(':bnobuild');
  });

  it('② 反证：不同 buildId ⇒ 键不同；同 buildId ⇒ 键相同（幂等）', () => {
    node = setMeta('build-A');
    const a1 = buildYinClientCacheKey(baseParams);
    const a2 = buildYinClientCacheKey(baseParams);
    expect(a1).toBe(a2);
    node.remove();
    node = setMeta('build-B');
    const b1 = buildYinClientCacheKey(baseParams);
    expect(b1).not.toBe(a1);
  });

  it('③ 其它维度仍在（半径/评估点变化会改键）', () => {
    node = setMeta('build-A');
    const k1 = buildYinClientCacheKey(baseParams);
    const k2 = buildYinClientCacheKey({ ...baseParams, radiusKm: 3 });
    const k3 = buildYinClientCacheKey({ ...baseParams, evaluatePoint: { coord: [34.38, 109.25], facing: 180 } });
    expect(k2).not.toBe(k1);
    expect(k3).not.toBe(k1);
  });
});
