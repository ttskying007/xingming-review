/**
 * B3425：影像分析结果短 TTL 缓存锁
 *
 * 由来（日志驱动）：`user_activity-20261021.jsonl` 3 次 `GET /api/imagery/analyze`
 * 耗时 53s / 53s / 58s（均 200）——每点都要 取 grid² 瓦片 → 解码 → 分类 → 连通域，
 * 同点位数分钟内重复分析（重跑/切面板）即再付一次全价。
 *
 * 设计：键 = zoom/grid/lat/lng（1e-5≈1m）；TTL 10min；上限 30 条 LRU 淘汰；
 * 命中返回原 payload + `cached:true` / `cacheAgeMs`（附加字段，前端零改动）；
 * 失败路径不缓存（上游恢复即可重取）。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  imageryCacheKey,
  getCachedImagery,
  putCachedImagery,
  clearImageryCacheForTest,
  IMAGERY_CACHE,
} from '../../server/routes/dem_proxy';

describe('B3425 影像分析结果缓存', () => {
  beforeEach(() => clearImageryCacheForTest());

  it('锁1：键按 1e-5 度归并（同点命中、邻点不误命中），zoom/grid 参与', () => {
    expect(imageryCacheKey(34.3812, 109.2545, 18, 2)).toBe(imageryCacheKey(34.3812001, 109.2545001, 18, 2));
    expect(imageryCacheKey(34.3812, 109.2545, 18, 2)).not.toBe(imageryCacheKey(34.3813, 109.2545, 18, 2));
    expect(imageryCacheKey(34.3812, 109.2545, 18, 2)).not.toBe(imageryCacheKey(34.3812, 109.2545, 19, 2));
    expect(imageryCacheKey(34.3812, 109.2545, 18, 2)).not.toBe(imageryCacheKey(34.3812, 109.2545, 18, 3));
  });

  it('锁2：命中返回原 payload 与年龄；TTL 过期即失效', () => {
    const k = imageryCacheKey(34.3812, 109.2545, 18, 2);
    const payload = { ok: true, counts: { water: 1 } };
    putCachedImagery(k, payload, 1_000);
    const hit = getCachedImagery(k, 1_000 + 5_000);
    expect(hit).toBeTruthy();
    expect(hit!.payload).toBe(payload);
    expect(hit!.ageMs).toBe(5_000);
    // TTL 边界：恰好过期即不再返回
    expect(getCachedImagery(k, 1_000 + IMAGERY_CACHE.TTL_MS + 1)).toBeNull();
    // 过期后条目被清除
    expect(getCachedImagery(k, 1_000 + IMAGERY_CACHE.TTL_MS + 2)).toBeNull();
  });

  it('锁3：上限 30 条，超限淘汰最旧（LRU：命中会续命）', () => {
    expect(IMAGERY_CACHE.MAX).toBe(30);
    for (let i = 0; i < 31; i++) putCachedImagery(`k${i}`, { i }, 1_000 + i);
    expect(getCachedImagery('k0', 1_100)).toBeNull(); // 最旧被淘汰
    expect(getCachedImagery('k30', 1_100)).toBeTruthy();
    // 续命验证：读一次 k1 → 再写入新键 → k1 应仍在（被淘汰的是 k2）
    expect(getCachedImagery('k1', 1_200)).toBeTruthy();
    putCachedImagery('k31', { i: 31 }, 1_300);
    expect(getCachedImagery('k1', 1_400)).toBeTruthy();
    expect(getCachedImagery('k2', 1_400)).toBeNull();
  });

  it('锁4：路由接线正确（命中短路 + miss 落缓存 + 失败不缓存）', () => {
    const src = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');
    expect(src).toContain("res.setHeader('X-Imagery-Cache', 'hit')");
    expect(src).toContain("res.setHeader('X-Imagery-Cache', 'miss')");
    expect(src).toContain('putCachedImagery(cacheKey, payload)');
    // 502/500 在 try/catch 内，catch 分支直接返回错误、不落缓存
    const catchBlock = src.slice(src.indexOf("} catch (e) {", src.indexOf('putCachedImagery(cacheKey, payload)')));
    expect(catchBlock.slice(0, 200)).not.toContain('putCachedImagery');
  });
});
