/**
 * B4233 — **星历缓存命中率要能被看见**（`calculateMonthlyTriggers` 的 2.6s 全压在它身上）
 *
 * ## 现场（2026-11-10）
 * `[perf] calculateMonthlyTriggers` 在冷算里占 **1,102ms(19%)** —— 一度以为是算法热点。
 * 单独量 81 年（= 972 个中气 JD）：
 * ```
 * 第 1 张盘（行星位置缓存全空）2,666ms
 * 第 2 张盘（972 个 JD 已缓存）    8ms
 * 第 3 张盘                      11ms
 * ```
 * ⇒ 成本是**冷启动**，且 `ORBITAL_CACHE`（容量 2000，注释写明"必须全量驻留"）**已经**解决了跨请求复用。
 *
 * 但此前**没有任何地方**能回答"这个缓存在生产里到底命中没有"——只有读代码知道它存在（B3853b 同族）。
 *
 * ## 本批
 * 1. `LRUCache` 加 `hits/misses/evictions` + `stats()`；`ephemerisCacheStats()` 导出两级缓存统计；
 * 2. `/api/health.caches.ephemeris` 暴露；
 * 3. `patrol:health` 三条判据：**有量而命中恒 0** ⇒ WARN；占用 >90% ⇒ WARN；否则 OK（打印命中率）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ephemerisCacheStats, __resetEphemerisCacheForTest, calculateHighPrecisionOrbitalPositions } from '../../src/engine/astro_ephemeris.ts';

const EPH = readFileSync(new URL('../../src/engine/astro_ephemeris.ts', import.meta.url), 'utf8');
const SERVER = readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
const PATROL = readFileSync(new URL('../../scripts/health_patrol.mjs', import.meta.url), 'utf8');
/** B4309：判据（三态）已抽成纯函数模块 */
const RULES = readFileSync(new URL('../../scripts/lib/ephemeris_cache_rules.mjs', import.meta.url), 'utf8');

describe('B4233 锁1：缓存统计（行为）', () => {
  it('首次调用 miss、同 JD 再调用 hit；size 增长', () => {
    __resetEphemerisCacheForTest();
    const before = ephemerisCacheStats().orbital;
    expect(before.hits).toBe(0);
    calculateHighPrecisionOrbitalPositions(2451545.0, 116.4, 39.9, { withSpeed: false });
    const mid = ephemerisCacheStats().orbital;
    expect(mid.misses).toBeGreaterThan(0);           // 算了一次
    expect(mid.size).toBeGreaterThan(0);             // 进了缓存
    calculateHighPrecisionOrbitalPositions(2451545.0, 116.4, 39.9, { withSpeed: false });
    const after = ephemerisCacheStats().orbital;
    expect(after.hits).toBeGreaterThan(mid.hits);    // 第二次命中
  });

  it('统计形状稳定（size/maxSize/hits/misses/evictions 都是有限数）', () => {
    const st = ephemerisCacheStats();
    for (const k of ['orbital', 'analytical'] as const) {
      for (const f of ['size', 'maxSize', 'hits', 'misses', 'evictions'] as const) {
        expect(Number.isFinite(st[k][f]), `${k}.${f}`).toBe(true);
      }
      expect(st[k].maxSize).toBeGreaterThan(0);
    }
  });
});

describe('B4233 锁2：接线（health + 巡检）', () => {
  it('/api/health.caches.ephemeris 暴露两级缓存', () => {
    expect(SERVER).toContain('import { ephemerisCacheStats } from');
    // B4233b：health 里是展开的主线程统计 + worker 自报（不是裸调用）
    expect(SERVER).toContain('...ephemerisCacheStats(),');
    expect(SERVER).toContain('worker: enginePoolStats().workerEphemeris ?? null,');
  });

  it('巡检三条判据：命中恒 0 ⇒ WARN / 接近容量 ⇒ WARN / 否则 OK 且打印命中率', () => {
    // B4309：判据抽到 `scripts/lib/ephemeris_cache_rules.mjs`（三态），patrol 只做接线。
    // ⇒ 锁**能力**而不是锁位置：patrol 必须调用该纯函数，三个 code 与阈值必须仍在代码里存在。
    expect(PATROL).toContain('classifyEphemerisCache');
    expect(RULES).toContain("'ephemeris_cache_no_hit'");
    expect(RULES).toContain("'ephemeris_cache_near_cap'");
    expect(RULES).toContain("'ephemeris_cache'");
    expect(RULES).toContain('命中率');
    // 判据阈值写死在代码里（避免"永远绿"）；B4309 起"0 命中"还要看 size 是否重复
    expect(RULES).toContain('misses >= 20');
    expect(RULES).toContain('size < misses');
  });
});

// ─────────────────────────────────────────────────────────────
// B4233b：必须读 **worker 自报** 的那份（主线程恒 0 ⇒ 假读数）
// ─────────────────────────────────────────────────────────────
const WORKER = readFileSync(new URL('../../server/engine_worker.ts', import.meta.url), 'utf8');
const POOL = readFileSync(new URL('../../server/engine_pool.ts', import.meta.url), 'utf8');

describe('B4233 锁3：worker 自报（否则 health 里恒 0，等于没有）', () => {
  it('worker 在每条任务回传里带上 eph 统计', () => {
    expect(WORKER).toContain('const eph = ephemerisCacheStats();');
    expect(WORKER).toContain('json: JSON.stringify(report), segments, eph,');
  });

  it('池子保存 worker 自报并暴露到 enginePoolStats', () => {
    expect(POOL).toContain('workerEphemeris?:');
    expect(POOL).toContain('stats.workerEphemeris = msg.eph as');
  });

  it('health 同时给主线程与 worker 两份，且巡检**优先用 worker**', () => {
    expect(SERVER).toContain('worker: enginePoolStats().workerEphemeris ?? null,');
    expect(PATROL).toContain("const eph = (ephRaw && ephRaw.worker) ? ephRaw.worker : ephRaw;");
  });

  it('反证：主线程恒 0 时不许据此判"从未命中"（判据必须落在 worker 那份上）', () => {
    // 文档化的因果：主线程这份永远是 0，所以"misses>=20 && hits===0"只能用于 worker 数据
    expect(PATROL).toContain('主线程的星历缓存永远是');
  });
});
