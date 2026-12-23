/**
 * B4223 — 台账只记服务端耗时 ⇒ **用户等了 7.5 秒，台账只看到 1.4 秒**
 *
 * ## 现场（真机探针 B3637，2026-11-10）
 * ```
 * { analysis: 7530, texture: 1015, firstFrame: 1549 }        ← 用户视角：点寻龙 → 出结果 7.5s
 * slowResources: [{ name: "/api/fengshui/yin", dur: 1402 }]  ← 服务端只花了 1.4s
 * ```
 * 差额全在浏览器侧（OSM 三件套预取 + DEM 取数）。而 B4210 的台账：
 * - 只记 `totalMs`（服务端）；
 * - 阈值默认 **10s**；
 * ⇒ 用户还在等 8 秒时，**台账一行都不写** —— "没有读数"和"没有观测"是一回事。
 *
 * ## 处置
 * 1. 前端 `runPass` 记 `prefetchMs / demMs / totalMs`，随 POST `clientTimings` 上传；
 * 2. 服务端 `normalizeClientTimings()` 只做有限化（0 ≤ x ≤ 10min），**只进日志不参与计算**；
 * 3. 记录判据改为 `max(服务端 totalMs, 客户端 effectiveMs) >= YIN_PERF_SLOW_MS`；
 * 4. `logs:yin-perf` 与 `patrol:health` 优先用**用户等待**（客户端）口径，缺字段时退回服务端。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  buildYinPerfRow,
  maybeRecordSlowYinAnalysis,
  normalizeClientTimings,
  yinPerfClientSlowMs,
  yinPerfLogPath,
} from '../../server/yin_perf_store.ts';

const HOOK = readFileSync(new URL('../../src/components/panels/yin/useYinAnalysis.ts', import.meta.url), 'utf8');
const GATEWAY = readFileSync(new URL('../../src/services/analysis_gateway.ts', import.meta.url), 'utf8');
const SERVER = readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
const PATROL = readFileSync(new URL('../../scripts/health_patrol.mjs', import.meta.url), 'utf8');
const SUMMARY = readFileSync(new URL('../../scripts/yin_perf_summary.mjs', import.meta.url), 'utf8');

let dir: string;
const saved: Record<string, string | undefined> = {};
beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'b4223-'));
  for (const k of ['YIN_PERF_DIR', 'YIN_PERF_FILE', 'YIN_PERF_LOG', 'YIN_PERF_SLOW_MS']) {
    saved[k] = process.env[k]; delete process.env[k];
  }
  process.env.YIN_PERF_DIR = dir;
});
afterEach(() => {
  for (const k of Object.keys(saved)) {
    if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  }
  try { rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ }
});

describe('B4223 锁1：clientTimings 规范化（只做有限化）', () => {
  it('正常值原样保留，并算出 effectiveMs', () => {
    expect(normalizeClientTimings({ prefetchMs: 6100, demMs: 1600, totalMs: 7530 }))
      .toEqual({ prefetchMs: 6100, demMs: 1600, totalMs: 7530, effectiveMs: 7530 });
  });

  it('只有预取（无 totalMs）⇒ effectiveMs 取预取', () => {
    const r = normalizeClientTimings({ prefetchMs: 8000 });
    expect(r?.effectiveMs).toBe(8000);
  });

  it('脏数据一律丢弃：负数 / NaN / 超 10 分钟 / 字符串 / null', () => {
    expect(normalizeClientTimings({ prefetchMs: -1 })).toBeUndefined();
    expect(normalizeClientTimings({ prefetchMs: NaN })).toBeUndefined();
    expect(normalizeClientTimings({ prefetchMs: 600_001 })).toBeUndefined();
    expect(normalizeClientTimings({ prefetchMs: 'abc' })).toBeUndefined();
    expect(normalizeClientTimings(null)).toBeUndefined();
    expect(normalizeClientTimings('x')).toBeUndefined();
    // 部分合法 ⇒ 只保留合法的那些
    expect(normalizeClientTimings({ prefetchMs: 5000, demMs: -3 })).toEqual({
      prefetchMs: 5000, demMs: undefined, totalMs: undefined, effectiveMs: 5000,
    });
  });

  it('0 是合法值（不能被当成缺失）', () => {
    expect(normalizeClientTimings({ prefetchMs: 0, demMs: 0, totalMs: 0 }))
      .toMatchObject({ prefetchMs: 0, demMs: 0, totalMs: 0, effectiveMs: 0 });
  });
});

describe('B4223 锁2：阈值改按"用户等待"判定', () => {
  const REPORT = {
    results: [{ details: { osmTimings: { demMs: 100, terrainMs: 200, osmMs: 0, analysisMs: 2000, totalMs: 2600 } } }],
  };

  it('服务端 1.4s + 客户端 7.5s ⇒ **要记**（这就是本批的核心场景）', () => {
    const ok = maybeRecordSlowYinAnalysis({
      totalMs: 1402, report: REPORT, latitude: 34.3, longitude: 109.2,
      clientTimings: { prefetchMs: 6100, demMs: 1600, totalMs: 7530 },
    });
    expect(ok).toBe(true);
    const row = JSON.parse(readFileSync(yinPerfLogPath(), 'utf8').trim());
    expect(row.totalMs).toBe(1402);
    expect(row.client).toMatchObject({ prefetchMs: 6100, demMs: 1600, effectiveMs: 7530 });
  });

  it('两把尺子：客户端阈值默认 5s（5s 记、4.9s 不记）', () => {
    expect(yinPerfClientSlowMs()).toBe(5000);
    expect(maybeRecordSlowYinAnalysis({ totalMs: 900, report: REPORT, clientTimings: { totalMs: 4999 } })).toBe(false);
    expect(maybeRecordSlowYinAnalysis({ totalMs: 900, report: REPORT, clientTimings: { totalMs: 5000 } })).toBe(true);
  });

  it('服务端 1.4s + 客户端 3s ⇒ 不记（确实不慢，别把台账塞满）', () => {
    const ok = maybeRecordSlowYinAnalysis({
      totalMs: 1402, report: REPORT, clientTimings: { prefetchMs: 2000, demMs: 1000, totalMs: 3000 },
    });
    expect(ok).toBe(false);
  });

  it('没有客户端上报（老前端/脚本调用）⇒ 退回服务端口径', () => {
    expect(maybeRecordSlowYinAnalysis({ totalMs: 12_000, report: REPORT })).toBe(true);
    process.env.YIN_PERF_SLOW_MS = '100';
    process.env.YIN_PERF_LOG = '0';
    expect(maybeRecordSlowYinAnalysis({ totalMs: 200, report: REPORT })).toBe(false);
  });

  it('构建行时保留 client（供汇总工具按"用户等待"统计）', () => {
    const row = buildYinPerfRow({ totalMs: 900, report: REPORT, clientTimings: { prefetchMs: 5000 }, });
    expect(row.client?.effectiveMs).toBe(5000);
    expect(row.client?.prefetchMs).toBe(5000);
  });
});

describe('B4223 锁3：接线（浏览器要上报、服务端要收、工具要用）', () => {
  it('前端 runPass 记录三段并上报', () => {
    expect(HOOK).toContain('const __tPassStart = Date.now();');
    expect(HOOK).toContain('__demMs = Date.now() - __tDem;');
    expect(HOOK).toContain('const clientTimings = {');
    expect(HOOK).toContain('prefetchMs: prefetched ? undefined : __prefetchMs');
    expect(HOOK).toContain('remoteYinAnalysis(input, demData, getCustomPassagesSnapshot(), prefetchedMerged, clientTimings)');
  });

  it('网关把 clientTimings 放进 body', () => {
    expect(GATEWAY).toContain('clientTimings?: { prefetchMs?: number; demMs?: number; totalMs?: number }');
    expect(GATEWAY).toContain('...(clientTimings ? { clientTimings } : {})');
  });

  it('服务端把它交给台账', () => {
    expect(SERVER).toContain('clientTimings: (req.body as Record<string, unknown>)?.clientTimings');
  });

  it('巡检与汇总都优先用"用户等待"口径，且缺字段时说明原因', () => {
    expect(PATROL).toContain('client.effectiveMs');
    expect(PATROL).toContain('用户等待');
    expect(SUMMARY).toContain('用户等待（客户端）');
    expect(SUMMARY).toContain('客户端耗时未上报');
  });

  it('反证：不许把服务端耗时冒充成用户等待（汇总里两条分别打印）', () => {
    expect(SUMMARY).toContain('服务端耗时 p50');
    expect(SUMMARY).toContain('其中 OSM 预取 p50');
  });
});
