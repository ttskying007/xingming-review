/**
 * B3770 — DEM 与 OSM 互不依赖，却被串着等
 *
 * 实测：网络正常时阴宅分析 5.9–7.0s = DEM 取数 + OSM 扇出（2.8–6.0s）串行；
 * 而所有外网都在缓存/冷却里时**纯计算只要 ~0.3s**（terrain 40ms + analysis 230ms）。
 * ⇒ 用户等的这几秒全是两段外部取数在排队。
 *
 * 处置：浏览器侧在 DEM 之前就发起 OSM 三件套预取，结果经既有 `prefetched` 通道交给引擎。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildYinPrefetchSnapshot } from '../../src/engine/fengshui/yin/prefetch_snapshot.ts';

const HOOK = fs.readFileSync(path.join(process.cwd(), 'src/components/panels/yin/useYinAnalysis.ts'), 'utf8');

describe('B3770 客户端 OSM 预取与 DEM 并发', () => {
  it('锁1：预取在 fetchTerrainData 之前发起（不是之后）', () => {
    const promiseIdx = HOOK.indexOf('const osmPrefetch: Promise<PrefetchedSnapshot | undefined>');
    const demIdx = HOOK.indexOf('await fetchTerrainData(localBbox');
    expect(promiseIdx).toBeGreaterThan(0);
    expect(demIdx).toBeGreaterThan(promiseIdx);
    // 反证：预取必须"发起"而非 await（否则还是串行）
    expect(HOOK).toContain('const osmPrefetch: Promise<PrefetchedSnapshot | undefined> = (async () => {');
  });

  it('锁2：半径口径与引擎一致（max(2000, min(3000, halfExtent+500))），且卫星指数不在这里多等', () => {
    /**
     * B4321/B4323 迁移（**锁能力不锁字面量**）：半径口径从"硬编码 3km"改为
     * 「与引擎同一个推导函数」——水系跟寻龙范围、道路/桥塔守近场。
     * 判据不变：**预取半径必须与引擎同口径**（否则预取 3km、引擎 9km ⇒ 仍漏）。
     */
    expect(HOOK).toContain('resolveOsmRadius(halfExtent)');
    expect(HOOK).toContain('resolveOsmNearRadius(halfExtent)');
    expect(HOOK).toContain("from '../../../engine/fengshui/constants'");
    /**
     * B4214 迁移（**锁能力不锁字面量**）：快照字面量已收进 `buildYinPrefetchSnapshot()`。
     * 判据不变 —— **卫星指数不在预取里多等**（传入 null），改断言“调用点传了 null”。
     */
    expect(HOOK).toContain('buildYinPrefetchSnapshot({ water, roads, bridgeTower, satelliteCtx: null })');
  });

  it('锁3：预取结果经 prefetched 通道交给引擎，两条路径（远程/Worker）都传', () => {
    /**
     * B4223 迁移（**锁能力不锁字面量**）：预取收口改走 `__prefetchSettled`
     * （它只是 `osmPrefetch` 加了一次 settle 计时，语义不变）。
     */
    /**
     * B4224 迁移（**锁能力不锁字面量**）：预取收口改成分支写法
     * （Pass 2 已有快照就直接用；否则带着每秒进度刷新等待），语义不变。
     */
    expect(HOOK).toContain('let prefetchedMerged: PrefetchedSnapshot | undefined = prefetched;');
    expect(HOOK).toContain('prefetchedMerged = await __prefetchSettled;');
    expect(HOOK).toContain('const __prefetchSettled = osmPrefetch.then(');
    expect(HOOK).toContain('remoteYinAnalysis(input, demData, getCustomPassagesSnapshot(), prefetchedMerged, clientTimings)');
    expect(HOOK).toContain('}, prefetchedMerged as any),');
    // 反证：不许再有"只用传入的 prefetched"的旧写法（Pass 1 会因此丢掉预取）
    expect(HOOK).not.toContain('remoteYinAnalysis(input, demData, getCustomPassagesSnapshot(), prefetched)');
    expect(HOOK).not.toContain('remoteYinAnalysis(input, demData, getCustomPassagesSnapshot(), prefetched)'.replace(')', ', clientTimings)'));
  });

  it('锁4：预取失败要能回退（返回 undefined 让引擎自己取），并带上降级状态字段', () => {
    // B4957：缩进会随重构漂移 ⇒ 判据换成"catch 块里有 return undefined"
    expect(HOOK).toMatch(/\}\s*catch\s*\{[^}]{0,200}?return undefined;/);
    /**
     * B4214 迁移：降级状态字段由 `buildYinPrefetchSnapshot()` 产出（B3767 的判据不变）。
     * 这里改断言**构造器真的会带这两个字段**（行为级），而不是扫 hook 的字面量。
     */
    const snapFail = buildYinPrefetchSnapshot({ water: null, roads: [], bridgeTower: null });
    expect(snapFail.osmFetchFailed).toBe(true);
    expect(snapFail.osmFailDetail).toBe('水体/桥塔');
    expect(HOOK).toContain('buildYinPrefetchSnapshot({ water, roads, bridgeTower, satelliteCtx: null })');
  });
});
