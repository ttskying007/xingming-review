/**
 * B4222 — **降级报告不许进缓存**（否则"重新分析再定案"是空话）
 *
 * ## 现场（2026-11-10，47 名墓连跑两遍）
 * ```
 * 第 1 遍（13/47 取数降级）：min 61 / median 82 / veto 2（关林 71、明康陵 78）
 * 第 2 遍（ 1/47 降级）      ：min 65 / median 85 / veto 0
 * ```
 * 在两次之间用**同一 body** 复核「关林 / 明康陵」，拿到的却是第 1 遍的降级结论 ——
 * 因为 `fengshuiCache.set()` 无条件写入，**降级报告被当成正常结果缓存**。
 *
 * 这正是 B4086 告警里那句「建议检查服务端出站通道后**重新分析再定案**」的反面：
 * 缓存一命中，用户点了重试也是毫秒级拿回同一份降级报告，于是合理地以为"这块地就这样"。
 * （B3767 防的是"降级被洗白"，本条防的是"降级被记住"。）
 *
 * ## 判据（读引擎自证字段，不另算）
 * `osmDegraded === true` / `osmTimings.demSynthetic === true` / `demSource` 含 `synthetic` ⇒ 不写缓存。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { shouldCacheYinReport } from '../../server/fengshui_cache.ts';

const SERVER = readFileSync(new URL('../../server.ts', import.meta.url), 'utf8');
const MOD = readFileSync(new URL('../../server/fengshui_cache.ts', import.meta.url), 'utf8');

const wrap = (details: Record<string, unknown>) => ({ results: [{ details }] });

describe('B4222 锁1：判据（三种降级都不许缓存）', () => {
  it('正常报告 ⇒ 缓存', () => {
    const r = shouldCacheYinReport(wrap({ osmDegraded: false, osmTimings: { demSynthetic: false, demSource: 'copernicus' } }));
    expect(r.cache).toBe(true);
    expect(r.reason).toBe('ok');
  });

  it('OSM 降级 ⇒ 不缓存，原因带具体部件（B4211 的 osmDegradedDetail）', () => {
    const r = shouldCacheYinReport(wrap({ osmDegraded: true, osmDegradedDetail: '桥塔' }));
    expect(r.cache).toBe(false);
    expect(r.reason).toBe('osmDegraded(桥塔)');
  });

  it('合成 DEM ⇒ 不缓存（B4043 的兜底地形不能当测绘结果留下来）', () => {
    expect(shouldCacheYinReport(wrap({ osmDegraded: false, osmTimings: { demSynthetic: true } })).cache).toBe(false);
  });

  it('demSource=synthetic（老报告没 demSynthetic 字段）⇒ 也不缓存', () => {
    const r = shouldCacheYinReport(wrap({ osmDegraded: false, osmTimings: { demSource: 'fetch-synthetic' } }));
    expect(r.cache).toBe(false);
    expect(r.reason).toContain('synthetic');
  });
});

describe('B4222 锁2：边界与反证', () => {
  it('osmDegraded 缺省（undefined）≠ true ⇒ 缓存（旧报告不应因此永不被缓存）', () => {
    expect(shouldCacheYinReport(wrap({})).cache).toBe(true);
    expect(shouldCacheYinReport(wrap({ osmDegraded: undefined })).cache).toBe(true);
  });

  it('结构异常不改变缓存行为（否则一次脏数据会让整条链永久不缓存）', () => {
    expect(shouldCacheYinReport(null).cache).toBe(true);
    expect(shouldCacheYinReport({}).cache).toBe(true);
    expect(shouldCacheYinReport({ results: [] }).cache).toBe(true);
  });

  it('反证：把 osmDegraded 判据删掉会怎样 —— 用真降级对象验证"它确实返回 false"', () => {
    // 若不是靠 osmDegraded 这一条，这个对象会被判为可缓存（demSynthetic 为 false）
    const degraded = wrap({ osmDegraded: true, osmTimings: { demSynthetic: false, demSource: 'copernicus' } });
    expect(shouldCacheYinReport(degraded).cache).toBe(false);
    // 同一对象只改 osmDegraded ⇒ true。证明"是这条判据在起作用"
    expect(shouldCacheYinReport(wrap({ osmDegraded: false, osmTimings: { demSynthetic: false, demSource: 'copernicus' } })).cache)
      .toBe(true);
  });
});

describe('B4222 锁3：接线（server.ts 写缓存必须过判据，且拒绝留痕）', () => {
  it('yin 路由的 set 被判据包住', () => {
    // B4314：同一行还 import 了 `noteCacheWriteSkipped` / `cacheWriteSkippedStats`（跳过写入要计数）
    // ⇒ 锁**能力**：四个原有符号必须都在这一行里
    const importLine = SERVER.split(String.fromCharCode(10)).find((l) => l.includes("from './server/fengshui_cache.ts'")) ?? '';
    for (const sym of ['fengshuiCache', 'buildFengshuiCacheKey', 'buildYinCacheKeyBody', 'isFengshuiCacheBypassed', 'shouldCacheYinReport']) {
      expect(importLine, `import 缺 ${sym}`).toContain(sym);
    }
    const gateIdx = SERVER.indexOf('const gate = shouldCacheYinReport(report);');
    const setIdx = SERVER.indexOf('fengshuiCache.set(cacheKey, report);', gateIdx);
    expect(gateIdx).toBeGreaterThan(-1);
    expect(setIdx).toBeGreaterThan(gateIdx);
    // 在 gate 与 set 之间必须是 if (gate.cache)
    expect(SERVER.slice(gateIdx, setIdx)).toContain('if (gate.cache)');
  });

  it('拒绝时要打点（否则"这个地块为什么每次都要算 5 秒"无从解释）', () => {
    expect(SERVER).toContain('降级结果不入缓存');
  });

  it('模块注释写明"为什么这是缺陷而不是策略选择"（引 B4086 原文）', () => {
    expect(MOD).toContain('B4222');
    expect(MOD).toContain('重新分析再定案');
  });
});
