/**
 * B1353 永久锁：DEM 水系缓存跨会话持久化（IndexedDB）+ UI 预热。
 * 兑现 B1346 诚实差距「缓存为内存单槽非跨会话持久化」：
 *   - dem_stream_extraction.ts：openStreamIDB（无 indexedDB/异常静默降级 null）+
 *     loadDEMStreamsFromIDB / saveDEMStreamsToIDB（fire-and-forget 永不 throw）+
 *     extractDEMStreamsCachedAsync 三级（memory→idb→computed，idb 命中回填内存单槽）；
 *   - 同步路径 extractDEMStreamsCached 计算后 fire-and-forget 持久化（引擎零改动）；
 *   - YinTerrain3DScene：dem 可用时预热（与引擎同参 threshold:300/maxDim:400），
 *     IDB 命中→回填单槽→引擎同步调用免重算。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { demStreamCacheKey, loadDEMStreamsFromIDB, extractDEMStreamsCachedAsync, type DEMStreamExtractionResult } from '../../src/engine/fengshui/yin/dem_stream_extraction';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';

const MOD = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/dem_stream_extraction.ts'), 'utf8');
const SCENE = readFileSync(join(__dirname, '../../src/components/visualizations/YinTerrain3DScene.tsx'), 'utf8');

function makeDem(w = 8, h = 8): DEMGrid {
  const data = new Float32Array(w * h);
  for (let i = 0; i < data.length; i++) data[i] = (i % w) * 10 + Math.floor(i / w) * 5;
  return { width: w, height: h, bbox: [100, 30, 100.1, 30.1], data, resolution: 30 };
}

describe('B1353 DEM 水系跨会话缓存锁', () => {
  it('锁1 源码：IDB 层三导出 + 静默降级 + 三级异步入口在场', () => {
    expect(MOD).toContain("const DEM_STREAM_IDB_NAME = 'xmsy-dem-stream-cache';");
    expect(MOD).toContain('export async function loadDEMStreamsFromIDB(');
    expect(MOD).toContain('export function saveDEMStreamsToIDB(');
    expect(MOD).toContain('export async function extractDEMStreamsCachedAsync(');
    expect(MOD).toContain("if (typeof indexedDB === 'undefined') return resolve(null);"); // 无 IDB 静默降级
    expect(MOD).toContain("source: 'memory' | 'idb' | 'computed'"); // 三级 source
    expect(MOD).toContain('void saveDEMStreamsToIDB(key, result); // B1353：fire-and-forget 跨会话持久化（同步路径零阻塞）'); // 同步路径持久化
  });

  it('锁2 源码：场景预热调用与引擎同步路径同参（threshold:300/maxDim:400）', () => {
    expect(SCENE).toContain("import { extractDEMStreamsCachedAsync } from '../../engine/fengshui/yin/dem_stream_extraction';");
    expect(SCENE).toContain('void extractDEMStreamsCachedAsync(dem, { threshold: 300, maxDim: 400 });');
  });

  it('锁3 行为：无 indexedDB 环境 load 返回 null、async 入口降级 computed 且二次 memory 命中', async () => {
    // jsdom 默认无可用 indexedDB（或未初始化）——静默降级不 throw
    await expect(loadDEMStreamsFromIDB('nonexistent-key')).resolves.toBeNull();
    const dem = makeDem();
    const r1 = await extractDEMStreamsCachedAsync(dem);
    expect(r1.source === 'computed' || r1.source === 'idb').toBe(true);
    expect(Array.isArray(r1.result.streams ?? r1.result.lines ?? [])).toBe(true);
    const r2 = await extractDEMStreamsCachedAsync(dem);
    expect(r2.source).toBe('memory'); // 单槽回填命中
    expect(r2.result).toBe(r1.result); // 引用相等（免重算证明）
  });

  it('锁4 行为：cacheKey 确定性（同 DEM 双次一致、不同数据变化）', () => {
    const a = makeDem();
    expect(demStreamCacheKey(a)).toBe(demStreamCacheKey(a));
    const b = makeDem();
    b.data[0] += 999;
    expect(demStreamCacheKey(b)).not.toBe(demStreamCacheKey(a));
  });
});
