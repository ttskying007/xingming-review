/**
 * B3844 — DEM 水系"同一份网格算两次"：single-flight + await 后复查内存单槽
 *
 * 现场（`probe_b3637_yin3d_phases.mjs` 时间线）：
 * ```
 * 17938ms [DEMStreams] 同步计算（主线程阻塞） 68ms → 53 条
 * 17938ms [DEMStreams] async 计算 113ms 176×176 → 53 条   ← 同一网格、同一 key
 * ```
 * 原因：async 预热入口**只在最开头**查内存单槽；它 `await loadDEMStreamsFromIDB()` 期间
 * 引擎同步路径已算好并写入单槽，async 醒来不复查 ⇒ 重算一遍（多 78–113ms + 一次 IDB 写）。
 */
import { describe, it, expect } from 'vitest';
import {
  extractDEMStreamsCached,
  extractDEMStreamsCachedAsync,
  __demStreamComputeCount,
} from '../../src/engine/fengshui/yin/dem_stream_extraction';
import type { DEMGrid } from '../../src/engine/fengshui/dem_client';

/** 造一个"有河谷"的 40×40 网格（东低西高，中间一条沟） */
function makeDEM(seed = 1): DEMGrid {
  const w = 40;
  const h = 40;
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ridge = Math.abs(x - 20) * 3; // 中间低、两侧高
      data[y * w + x] = 500 + ridge + ((x * 7 + y * 13 + seed) % 5);
    }
  }
  return {
    width: w,
    height: h,
    data,
    bbox: [109.2, 34.3, 109.4, 34.5],
    resolution: 30,
    source: 'test',
  } as unknown as DEMGrid;
}

describe('B3844 DEM 水系算一次', () => {
  it('锁1：并发 async 调用共享 single-flight（同 key 只算一次）', async () => {
    const dem = makeDEM(11);
    const before = __demStreamComputeCount();
    const [a, b] = await Promise.all([
      extractDEMStreamsCachedAsync(dem, { threshold: 300, maxDim: 64 }),
      extractDEMStreamsCachedAsync(dem, { threshold: 300, maxDim: 64 }),
    ]);
    expect(a.result).toBe(b.result); // 同一个结果对象（共享 Promise）
    expect(__demStreamComputeCount() - before).toBe(1);
  });

  it('锁2（**事故回归**）：sync 先算完 → async 醒来复查内存，不再重算', async () => {
    const dem = makeDEM(22);
    const before = __demStreamComputeCount();
    // 先发 async（它会 await IDB），再立刻走 sync —— 正是组件 useEffect 与引擎构建的真实时序
    const asyncPromise = extractDEMStreamsCachedAsync(dem, { threshold: 300, maxDim: 64 });
    const syncResult = extractDEMStreamsCached(dem, { threshold: 300, maxDim: 64 });
    const asyncResult = await asyncPromise;
    expect(asyncResult.result).toBe(syncResult); // 命中同一份
    expect(__demStreamComputeCount() - before).toBe(1); // **只算一次**（修复前是 2）
  });

  it('锁3：不同网格仍要各自算（别把缓存做成"永远命中"）', async () => {
    const before = __demStreamComputeCount();
    const d1 = makeDEM(31);
    const d2 = makeDEM(32);
    const r1 = await extractDEMStreamsCachedAsync(d1, { threshold: 300, maxDim: 64 });
    const r2 = await extractDEMStreamsCachedAsync(d2, { threshold: 300, maxDim: 64 });
    expect(r1.result).not.toBe(r2.result);
    expect(__demStreamComputeCount() - before).toBe(2);
  });

  it('锁4：单槽语义不变——第二次同步调用命中缓存（不重算）', () => {
    const dem = makeDEM(41);
    const before = __demStreamComputeCount();
    const a = extractDEMStreamsCached(dem, { threshold: 300, maxDim: 64 });
    const b = extractDEMStreamsCached(dem, { threshold: 300, maxDim: 64 });
    expect(a).toBe(b);
    expect(__demStreamComputeCount() - before).toBe(1);
  });
});
