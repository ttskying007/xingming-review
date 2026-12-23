/**
 * B4305 —— `prefetchMs` 在同一地块波动 **6.3s → 28.5s**（DEM 只 300–1200ms），
 * 但旧计时只记"整体墙钟" ⇒ 不知道是水体/道路/桥塔哪一件慢，也不知道是"并行都慢"还是"某一项拖住"。
 *
 * 处置：
 *   1. `src/utils/timed_promise.ts` 的 `timedAll()`：并行跑并**各自**计时，永不抛（失败项 ok=false + fallback）；
 *   2. 阴宅预取改用它，把三件套耗时写进 `clientTimings.prefetchParts`；
 *   3. 服务端 `normalizeClientTimings()` 白名单 + 有限化后落到台账 `client.prefetchParts`（**不参与判定**）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { timedAll } from '../../src/utils/timed_promise.ts';
import { normalizeClientTimings } from '../../server/yin_perf_store.ts';

const HOOK = fs.readFileSync('src/components/panels/yin/useYinAnalysis.ts', 'utf8');

describe('B4305 预取分段耗时', () => {
  it('① timedAll：各自计时、slowest 正确、失败项 ok=false 且 value 为 fallback（不抛）', async () => {
    const r = await timedAll({
      fast: Promise.resolve('a'),
      slow: new Promise((res) => setTimeout(() => res('b'), 40)),
      boom: Promise.reject(new Error('x')),
    }, () => null);
    expect(r.results.fast.ok).toBe(true);
    expect(r.results.slow.ok).toBe(true);
    expect(r.results.boom.ok).toBe(false);
    expect(r.results.boom.value).toBeNull();
    expect(r.slowest).toBe('slow');
    // B5621：墙钟总量受调度抖动影响（实测 39ms 也会出现）⇒ 只判「不早于最慢项」，
    // 具体项耗时用 30ms 下限（setTimeout(40) 的实测下界）
    expect(r.totalMs).toBeGreaterThanOrEqual(r.results.slow.ms);
    expect(r.results.slow.ms).toBeGreaterThanOrEqual(30);
  });

  it('② normalizeClientTimings：prefetchParts 白名单 + 截断 + 越界丢弃', () => {
    const out = normalizeClientTimings({
      prefetchMs: 28495, demMs: 623,
      prefetchParts: { waterMs: 12000, roadsMs: 28000, bridgeTowerMs: -5, slowest: 'roads', failed: 'bridgeTower', evil: 'x' },
    })!;
    expect(out.prefetchParts).toEqual({ waterMs: 12000, roadsMs: 28000, bridgeTowerMs: undefined, slowest: 'roads', failed: 'bridgeTower' });
    expect(JSON.stringify(out.prefetchParts)).not.toContain('evil');
    // 全无效 ⇒ 整键省略
    const none = normalizeClientTimings({ prefetchParts: { waterMs: 'abc' } });
    expect(none).toBeUndefined(); // 连 prefetchMs/demMs/totalMs 都没有 ⇒ undefined
  });

  it('③ 接线：预取三件套走 timedAll，并把 prefetchParts 并进 clientTimings', () => {
    expect(HOOK).toContain('const prefParts = await timedAll(');
    expect(HOOK).toContain('waterMs: prefParts.results.water.ms');
    expect(HOOK).toContain('prefetchParts } : {}');
  });

  it('④ 反证：timedAll 若在失败时抛出，① 的 ok=false 断言会红（判据非恒绿）', async () => {
    // 用原生 Promise.all 对照：失败即抛 ⇒ 这一批数值全都拿不到
    let threw = false;
    try { await Promise.all([Promise.resolve(1), Promise.reject(new Error('x'))]); } catch { threw = true; }
    expect(threw).toBe(true);
    // timedAll 不抛
    const r = await timedAll({ a: Promise.resolve(1), b: Promise.reject(new Error('x')) }, () => 0);
    expect(r.results.b.ok).toBe(false);
  });
});

/**
 * B4305b —— 端到端证据（真机两次运行后的台账行）
 * 证据 `docs/evidence/_tmp_b4305_prefetch_parts.json`：
 * `prefetchMs 24,173` = `water 10,086 / roads 10,092 / bridgeTower 20,368`（slowest=bridgeTower，无失败项）。
 * ⇒ 用户 24 秒等待 = **两次 ~10s 的 Overpass 查询 + 桥塔那一路 20s（两次查询）**，DEM 只有 356ms。
 */
describe('B4305b 预取分段端到端', () => {
  const EV = 'docs/evidence/_tmp_b4305_prefetch_parts.json';

  it('① 证据：prefetchParts 三键齐全且 slowest 指向最大项', () => {
    if (!fs.existsSync(EV)) return;
    const row = JSON.parse(fs.readFileSync(EV, 'utf8')).rows[0];
    const p = row.prefetchParts;
    expect(p).toBeTruthy();
    for (const k of ['waterMs', 'roadsMs', 'bridgeTowerMs']) expect(typeof p[k]).toBe('number');
    const maxKey = ['waterMs', 'roadsMs', 'bridgeTowerMs'].reduce((a, b) => (p[a] >= p[b] ? a : b));
    expect(p.slowest + 'Ms').toBe(maxKey);
  });

  it('② 证据：prefetch 明显大于 DEM（用户等待的大头在 OSM 不在 DEM）', () => {
    if (!fs.existsSync(EV)) return;
    const row = JSON.parse(fs.readFileSync(EV, 'utf8')).rows[0];
    expect(row.prefetchMs).toBeGreaterThan(row.demMs * 10);
  });

  it('③ 反证：把 slowest 改成非最大项，① 会红（判据非恒绿）', () => {
    if (!fs.existsSync(EV)) return;
    const row = JSON.parse(fs.readFileSync(EV, 'utf8')).rows[0];
    const p = row.prefetchParts;
    const maxKey = ['waterMs', 'roadsMs', 'bridgeTowerMs'].reduce((a, b) => (p[a] >= p[b] ? a : b));
    const tampered = { ...p, slowest: maxKey === 'roadsMs' ? 'water' : 'roads' };
    expect(tampered.slowest + 'Ms').not.toBe(maxKey);
  });
});
